/**
 * Uploads to R2 the audio of the playable tracks that is not there yet:
 * `bun run upload-audio` (`bun run deploy` runs it first, also in Workers Builds). File names carry a
 * content hash, so a file that is already in the bucket never changes.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import config from '../cloudflare.config.ts'
import { isPlayable } from '../src/shared/catalog.ts'
import { AUDIO_DIR, ROOT, readCatalog } from './catalog-store.ts'
import { CliError, c, runCli } from './cli.ts'

const BUCKET = 'sudo-fm-audio'
const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID ?? config.accountId }

/** cf prints the objects on stdout and the cursor of the next page on stderr. */
const uploadedKeys = (): Set<string> => {
  const cf = path.join(ROOT, 'node_modules', 'cf', 'bin', 'cf')
  const keys = new Set<string>()
  let cursor: string | undefined
  do {
    const args = ['r2', 'objects', 'list', '--bucket-name', BUCKET, '--per-page', '1000', ...(cursor ? ['--cursor', cursor] : [])]
    const { status, stdout, stderr } = spawnSync(process.execPath, [cf, ...args], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    if (status !== 0) throw new CliError(`Could not list the ${BUCKET} bucket:\n${stderr || stdout}`)
    for (const { key } of JSON.parse(stdout) as { key: string }[]) keys.add(key)
    cursor = /"is_truncated":true/.test(stderr) ? /"cursor":"([^"]+)"/.exec(stderr)?.[1] : undefined
  } while (cursor)
  return keys
}

runCli(async () => {
  const files = (await readCatalog()).filter(isPlayable).map((track) => track.file)
  const uploaded = uploadedKeys()
  const pending = files.filter((file) => !uploaded.has(file)).map((file) => ({ key: file, file: path.join(AUDIO_DIR, file) }))
  const missing = pending.filter(({ file }) => !existsSync(file))
  if (missing.length > 0) throw new CliError(`Not in audio/ nor in R2 (run "bun run upload-audio" where the files are): ${missing.map(({ key }) => key).join(', ')}`)
  if (pending.length === 0) {
    console.log(c.dim(`R2 already has the audio of the ${files.length} playable tracks.`))
    return
  }

  const dir = await mkdtemp(path.join(tmpdir(), 'sudo-fm-'))
  try {
    const list = path.join(dir, 'files.json')
    await writeFile(list, JSON.stringify(pending))
    // cf cannot set Cache-Control on an object, so this one goes through wrangler.
    const wrangler = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
    const headers = ['--content-type', 'audio/mp4', '--cache-control', 'public, max-age=31536000, immutable']
    execFileSync(process.execPath, [wrangler, 'r2', 'bulk', 'put', BUCKET, '--remote', '--filename', list, ...headers], { cwd: ROOT, env, stdio: ['ignore', 'inherit', 'inherit'] })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  console.log(`${c.green('✓')} uploaded ${pending.length} track(s) to ${BUCKET}`)
})
