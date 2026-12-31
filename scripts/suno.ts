#!/usr/bin/env node
/**
 * Suno batch mode. Suno has no API we can use, so you still click "Create" in
 * Suno; everything around it is automated (SUNO_WORKFLOW.md → "Modo tanda").
 *
 *   pnpm suno:batch [count] [--presets a,b] [--seed n] [--no-open]
 *   pnpm suno:import [dir] [--plan pro] [--move] [--dry-run]
 *   pnpm suno queue | page | clear
 *
 * The queue lives in `.suno/` (git-ignored): `queue.json` and `queue.html`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { slugify } from '../src/shared/catalog.ts'
import {
  checkAudio,
  findOrder,
  parseMeanVolume,
  parseSilence,
  planBatch,
  seededRandom,
  SUNO_EXCLUDE_STYLES,
  SUNO_PRESETS,
  type AudioMeasurements,
  type SunoOrder,
} from '../src/shared/suno.ts'
import { addTrack, AUDIO_EXTENSIONS, audioDuration, contentHash, findDuplicate, formatDuration, hasFfmpeg, hasSilice, readCatalog, ROOT } from './catalog-store.ts'
import { ask, c, CliError, interactive, runCli } from './cli.ts'
import { renderQueuePage } from './suno-page.ts'

const QUEUE_DIR = path.join(ROOT, '.suno')
const QUEUE = path.join(QUEUE_DIR, 'queue.json')
const PAGE = path.join(QUEUE_DIR, 'queue.html')
const MAX_BATCH = 100

const isOpen = (order: SunoOrder) => order.imported.length === 0

const readQueue = async (): Promise<SunoOrder[]> => (existsSync(QUEUE) ? (JSON.parse(await readFile(QUEUE, 'utf8')) as SunoOrder[]) : [])

/** Saves the queue and regenerates the page with the open orders. */
const writeQueue = async (orders: SunoOrder[]) => {
  await mkdir(QUEUE_DIR, { recursive: true })
  await writeFile(QUEUE, `${JSON.stringify(orders, null, 2)}\n`)
  await writeFile(PAGE, renderQueuePage(orders.filter(isOpen), SUNO_EXCLUDE_STYLES))
}

const openPage = (open = true) => {
  const opener = process.platform === 'darwin' ? 'open' : process.platform === 'linux' ? 'xdg-open' : null
  if (open && opener && interactive) spawnSync(opener, [PAGE])
  else console.log(`  open ${c.bold(path.relative(process.cwd(), PAGE))}`)
}

// ─── batch ──────────────────────────────────────────────────────────────────

const batch = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    allowNegative: true,
    options: { presets: { type: 'string' }, seed: { type: 'string' }, open: { type: 'boolean', default: true } },
  })

  const count = Number(positionals[0] ?? 10)
  if (!Number.isInteger(count) || count < 1 || count > MAX_BATCH) throw new CliError(`Count must be an integer between 1 and ${MAX_BATCH}`)

  const wanted = values.presets?.split(',').map(slugify).filter(Boolean)
  const unknown = wanted?.filter((id) => !SUNO_PRESETS.some((p) => p.id === id)) ?? []
  if (unknown.length > 0) throw new CliError(`Unknown preset(s): ${unknown.join(', ')}. Available: ${SUNO_PRESETS.map((p) => p.id).join(', ')}`)
  const presets = wanted ? SUNO_PRESETS.filter((p) => wanted.includes(p.id)) : SUNO_PRESETS

  const seed = values.seed === undefined ? Math.floor(Math.random() * 2 ** 32) : Number(values.seed)
  if (!Number.isInteger(seed)) throw new CliError(`Invalid seed "${values.seed}"`)

  const [catalog, queue] = await Promise.all([readCatalog(), readQueue()])
  const takenTitles = [...catalog.flatMap((t) => [t.title, t.id]), ...queue.map((o) => o.title)]
  const orders = planBatch({ count, presets, random: seededRandom(seed), takenTitles })
  await writeQueue([...queue, ...orders])

  console.log(c.bold(`\n＋ ${count} new Suno ${count === 1 ? 'order' : 'orders'}\n`))
  for (const order of orders) console.log(`  ${order.title.padEnd(24)} ${c.dim(`${order.preset} · ${order.variation}`)}`)
  console.log(c.dim(`\n  seed ${seed} · ${queue.filter(isOpen).length + count} open in the queue\n`))
  openPage(values.open)
  console.log(`  when done: ${c.bold('pnpm suno:import --plan <your plan>')}\n`)
}

// ─── import ─────────────────────────────────────────────────────────────────

const SUNO_SONG_URL = /https:\/\/(?:www\.)?suno\.(?:com|ai)\/song\/[\w-]+/

/** Tag title, duration and (if Suno embedded it) the song URL. */
const readInfo = async (file: string): Promise<{ title?: string | undefined; duration?: number | undefined; sunoUrl?: string | undefined }> => {
  try {
    const { parseFile } = await import('music-metadata')
    const { common, format, native } = await parseFile(file, { duration: true, skipCovers: true })
    return { title: common.title, duration: format.duration, sunoUrl: SUNO_SONG_URL.exec(JSON.stringify(native))?.[0] }
  } catch {
    return {}
  }
}

/** Log of an audio analysis. silice prints the same lines as ffmpeg, which is the fallback. */
const ffmpegLog = (args: string[]) => {
  const command = ['-hide_banner', '-nostats', ...args, '-f', 'null', '-']
  if (hasSilice()) {
    const { status, stderr } = spawnSync('silice', command, { encoding: 'utf8' })
    if (status === 0) return stderr
  }
  const result = spawnSync('ffmpeg', command, { encoding: 'utf8' })
  if (result.error) throw new CliError(`could not run ffmpeg: ${result.error.message}`)
  if (result.status !== 0) throw new CliError(`ffmpeg could not read the file: ${result.stderr.trim().split('\n').at(-1) ?? ''}`)
  return result.stderr
}

const measure = (file: string, duration: number): AudioMeasurements => {
  const silence = parseSilence(ffmpegLog(['-i', file, '-af', 'silencedetect=noise=-55dB:d=1']), duration)
  const endVolumeDb = parseMeanVolume(ffmpegLog(['-sseof', '-1', '-i', file, '-af', 'volumedetect']))
  return { duration, leadingSilence: silence.leading, trailingSilence: silence.trailing, endVolumeDb }
}

const importDownloads = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { plan: { type: 'string' }, move: { type: 'boolean', default: false }, 'dry-run': { type: 'boolean', default: false } },
  })
  const dryRun = values['dry-run']
  const dir = path.resolve(process.cwd(), positionals[0] ?? path.join(os.homedir(), 'Downloads'))
  if (!existsSync(dir)) throw new CliError(`Folder not found: ${dir}`)
  if (!hasSilice() && !hasFfmpeg()) throw new CliError('suno:import needs silice or ffmpeg (brew install ffmpeg)')

  const queue = await readQueue()
  if (queue.length === 0) throw new CliError('The queue is empty. Plan a batch first: pnpm suno:batch')

  // Rights depend on the plan you had when generating, so it is required.
  const plan = (values.plan ?? (dryRun ? '' : await ask('Suno plan when you generated them (e.g. pro, premier)'))).trim().toLowerCase()
  if (!plan && !dryRun) throw new CliError('Pass the Suno plan you had when generating: --plan pro')

  const names = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort()

  console.log(c.bold(`\n⇣ ${dryRun ? 'Checking' : 'Importing'} Suno downloads from ${dir}\n`))
  const added: Array<{ id: string; file: string }> = []
  let rejected = 0
  let known = 0
  let unmatched = 0

  for (const name of names) {
    const source = path.join(dir, name)
    const info = await readInfo(source)
    const order = findOrder(queue, [name, info.title ?? ''])
    if (!order) {
      unmatched++
      continue
    }
    try {
      const duplicate = findDuplicate(await readCatalog(), await contentHash(source))
      if (duplicate) {
        known++
        console.log(c.dim(`  · ${name}: already in the catalog as ${duplicate.id}`))
        continue
      }

      const duration = info.duration ?? (await audioDuration(source))
      if (!duration) throw new CliError('could not read the duration')
      const { problems, warnings } = checkAudio(measure(source, duration))
      if (problems.length > 0) {
        rejected++
        console.log(`  ${c.red('✗')} ${name}: ${problems.join('; ')}`)
        continue
      }

      const notes = [...warnings, ...(order.imported.length > 0 ? [`another take of "${order.title}" is already in: approve only the best one`] : [])]
      const label = c.dim(`${formatDuration(duration)} · ${order.preset} · ${order.variation}`)
      if (dryRun) {
        console.log(`  ${c.green('✓')} ${name} → ${order.title} ${label}`)
      } else {
        const { track } = await addTrack(
          source,
          { title: order.title, genres: order.genres, moods: order.moods, bpm: order.bpm, preset: order.preset, prompt: order.prompt, sunoUrl: info.sunoUrl, plan },
          { normalize: true, move: values.move },
        )
        order.imported.push(track.id)
        await writeQueue(queue)
        added.push(track)
        console.log(`  ${c.green('✓')} ${track.id} ${label}`)
      }
      for (const note of notes) console.log(c.amber(`      ! ${note}`))
    } catch (error) {
      rejected++
      console.log(`  ${c.red('✗')} ${name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const matched = names.length - unmatched
  console.log(
    c.dim(`\n  ${matched} matched the queue · ${dryRun ? `${matched - rejected - known} would be added` : `${added.length} added`} · ${rejected} rejected · ${known} already imported · ${unmatched} other files ignored`),
  )
  if (rejected > 0) console.log(c.dim(`  rejected files stay in ${dir}`))
  if (added.length === 0) {
    console.log('')
    return
  }

  console.log(`
  ${c.amber('rights: pending')}: nothing plays until you approve it. For each one, listen to the whole take and then:
`)
  for (const track of added) {
    console.log(`    open audio/${track.file}`)
    console.log(`    pnpm approve-track ${c.bold(track.id)}   ${c.dim('or')}   pnpm tracks reject ${track.id}\n`)
  }
  console.log(`  then: git add audio catalog && git commit && ${c.bold('pnpm run deploy')}\n`)
}

// ─── queue ──────────────────────────────────────────────────────────────────

const showQueue = async () => {
  const queue = await readQueue()
  const open = queue.filter(isOpen)
  if (open.length === 0) console.log(c.dim('No open orders. Plan a batch: pnpm suno:batch 20'))
  for (const order of open) console.log(`  ${order.title.padEnd(24)} ${c.dim(`${order.preset} · ${order.variation} · ${order.createdAt.slice(0, 10)}`)}`)
  console.log(c.dim(`\n${open.length} open · ${queue.length - open.length} imported`))
}

const clearQueue = async () => {
  const queue = await readQueue()
  const kept = queue.filter((o) => !isOpen(o))
  await writeQueue(kept)
  console.log(`  ${c.green('✓')} dropped ${queue.length - kept.length} open orders`)
}

const HELP = `ship.fm · Suno batch mode

  pnpm suno:batch [count] [--presets a,b] [--seed n] [--no-open]
      plan <count> songs (default 10) and open a page with copy buttons
  pnpm suno:import [dir] [--plan pro] [--move] [--dry-run]
      add the matching downloads (default ~/Downloads) as pending tracks
  pnpm suno queue      list open orders
  pnpm suno page       open the page again
  pnpm suno clear      drop the open orders you will not generate

  presets: ${SUNO_PRESETS.map((p) => p.id).join(', ')}
`

const main = async () => {
  const [command, ...rest] = process.argv.slice(2)
  switch (command) {
    case 'batch':
      return batch(rest)
    case 'import':
      return importDownloads(rest)
    case 'queue':
      return showQueue()
    case 'page':
      await writeQueue(await readQueue())
      return openPage()
    case 'clear':
      return clearQueue()
    default:
      console.log(HELP)
  }
}

runCli(main)
