#!/usr/bin/env node
/**
 * Catalog CLI. Runs with plain Node (type stripping), no build step.
 *
 *   pnpm add-track ./song.mp3 [--title "Night Shift"] [--genres lofi,jazz-hop]
 *                  [--moods late-night,rainy] [--bpm 78] [--suno https://suno.com/song/…]
 *                  [--preset midnight-rhodes] [--plan pro] [--prompt "…"]
 *                  [--id night-shift] [--move] [--normalize] [--yes]
 *   pnpm approve-track <id> [--notes "…"] [--yes]
 *   pnpm tracks list
 *   pnpm tracks activate <id> | deactivate <id>
 *   pnpm tracks reject <id> [--yes]
 */
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { isPlayable, normalizeTags, slugify } from '../src/shared/catalog.ts'
import type { Track } from '../src/shared/types.ts'
import { addTrack, AUDIO_DIR, contentHash, findDuplicate, formatDuration, readCatalog, writeCatalog } from './catalog-store.ts'
import { ask, c, CliError, confirm, runCli } from './cli.ts'

const SUGGESTED_GENRES = ['lofi', 'jazz', 'jazz-hop', 'hip-hop', 'boom-bap', 'chillhop', 'rhodes', 'piano', 'ambient', 'downtempo']
const SUGGESTED_MOODS = ['late-night', 'rainy', 'calm', 'warm', 'dreamy', 'nostalgic', 'mellow', 'focus', 'sunrise']

const titleFromFile = (file: string) =>
  path
    .basename(file, path.extname(file))
    .replace(/[_-]+/g, ' ')
    .replace(/\s*\((?:\d+|[a-f0-9-]{8,})\)\s*$/i, '')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim()

// ─── add ────────────────────────────────────────────────────────────────────

const add = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      title: { type: 'string' },
      artist: { type: 'string' },
      genres: { type: 'string' },
      moods: { type: 'string' },
      bpm: { type: 'string' },
      source: { type: 'string' },
      'source-url': { type: 'string' },
      license: { type: 'string' },
      'license-url': { type: 'string' },
      notes: { type: 'string' },
      suno: { type: 'string' },
      preset: { type: 'string' },
      plan: { type: 'string' },
      prompt: { type: 'string' },
      id: { type: 'string' },
      duration: { type: 'string' },
      move: { type: 'boolean', default: false },
      normalize: { type: 'boolean', default: false },
    },
  })

  const input = positionals[0]
  if (!input) throw new CliError('Usage: pnpm add-track ./song.mp3 [--title …] [--genres a,b] [--moods a,b] [--bpm 78] [--suno URL]')
  const source = path.resolve(process.cwd(), input)
  if (!existsSync(source)) throw new CliError(`File not found: ${input}`)
  const catalog = await readCatalog()
  const duplicate = findDuplicate(catalog, await contentHash(source))
  if (duplicate) throw new CliError(`This audio is already in the catalog as "${duplicate.id}".`)

  console.log(c.bold(`\n＋ ${path.basename(source)}\n`))

  const title = (values.title ?? (await ask('Title', titleFromFile(source)))).trim() || titleFromFile(source)
  const artist = values.artist?.trim() || undefined
  const genres = normalizeTags((values.genres ?? (await ask(`Genres ${c.dim(`e.g. ${SUGGESTED_GENRES.slice(0, 5).join(',')}`)}`))).split(','))
  const moods = normalizeTags((values.moods ?? (await ask(`Moods ${c.dim(`e.g. ${SUGGESTED_MOODS.slice(0, 4).join(',')}`)}`))).split(','))
  const bpmRaw = values.bpm ?? (await ask('BPM (optional)'))
  const sourceKind = (values.source ?? 'suno') as Track['source']
  if (sourceKind !== 'suno' && sourceKind !== 'cc-by' && sourceKind !== 'cc0') throw new CliError(`Invalid source "${sourceKind}" (use suno, cc-by or cc0)`)
  const sunoUrl = sourceKind === 'suno' ? (values.suno ?? (await ask('Suno URL (optional)'))).trim() : ''
  const preset = values.preset ? slugify(values.preset) : ''
  const plan = sourceKind === 'suno' ? (values.plan ?? (await ask('Suno plan when generated (optional, e.g. pro/premier)'))).trim().toLowerCase() : ''

  const bpm = bpmRaw ? Number(bpmRaw) : undefined
  if (bpm !== undefined && !(bpm >= 30 && bpm <= 250)) throw new CliError(`Invalid BPM "${bpmRaw}"`)
  if (sunoUrl && !/^https:\/\/(?:www\.)?(?:app\.)?suno\.(?:com|ai)\//.test(sunoUrl)) throw new CliError(`"${sunoUrl}" does not look like a Suno URL`)
  if (genres.length === 0) console.log(c.amber('  ! no genres: style analytics will be less useful'))

  if (values.normalize) console.log(c.dim('  normalizing loudness to -16 LUFS…'))
  const { track, size } = await addTrack(
    source,
    {
      title,
      artist,
      genres,
      moods,
      bpm,
      source: sourceKind,
      sourceUrl: values['source-url']?.trim(),
      license: values.license?.trim(),
      licenseUrl: values['license-url']?.trim(),
      notes: values.notes?.trim(),
      sunoUrl,
      plan,
      preset,
      prompt: values.prompt,
      id: values.id,
      duration: values.duration ? Number(values.duration) : undefined,
    },
    { normalize: values.normalize, move: values.move },
  )
  const { id, file } = track

  console.log(`
  ${c.green('✓')} added ${c.bold(id)} ${c.dim(`· ${formatDuration(track.duration)} · ${(size / 1048576).toFixed(1)} MiB · audio/${file}`)}
  ${c.amber('rights: pending')} — it will NOT play until you approve it.

  next:
    1. listen to it once more (no vocals? no artefacts?)
    2. ${c.bold(`pnpm approve-track ${id}`)}
    3. ${c.bold('pnpm run deploy')}
`)
}

// ─── approve / activate / deactivate / reject ────────────────────────────────────────

const findTrack = (catalog: Track[], id: string | undefined): Track => {
  if (!id) throw new CliError('Missing track id. See `pnpm tracks list`.')
  const track = catalog.find((t) => t.id === id)
  if (!track) throw new CliError(`No track with id "${id}". See \`pnpm tracks list\`.`)
  return track
}

const approve = async (args: string[]) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { notes: { type: 'string' }, yes: { type: 'boolean', short: 'y', default: false } },
  })
  const catalog = await readCatalog()
  const track = findTrack(catalog, positionals[0])
  if (!existsSync(path.join(AUDIO_DIR, track.file))) throw new CliError(`audio/${track.file} is missing`)
  if (track.rightsStatus === 'approved') {
    console.log(c.dim(`"${track.id}" is already approved (${track.approvedAt ?? 'no date'}).`))
    return
  }

  console.log(`
  ${c.bold(track.title)} ${c.dim(`(${track.id})`)}
  suno: ${track.sunoUrl ?? c.dim('—')} · plan: ${track.sunoPlan ?? c.amber('unknown')}

  Before approving, confirm that:
    • the Suno plan you had when generating it allows the use you make of it
      (check Suno's current terms — this is not legal advice);
    • it has no vocals, spoken words or recognisable melodies/samples;
    • the prompt did not imitate a specific artist.
`)
  if (!values.yes && !(await confirm('Approve for broadcast?'))) {
    console.log(c.dim('Not approved. Re-run with --yes in non-interactive shells.'))
    return
  }

  track.rightsStatus = 'approved'
  track.approvedAt = new Date().toISOString()
  if (values.notes) track.rightsNotes = values.notes
  await writeCatalog(catalog)
  console.log(`  ${c.green('✓')} approved. ${track.active ? `Deploy to put it on air: ${c.bold('pnpm run deploy')}` : c.amber(`It is inactive: pnpm tracks activate ${track.id}`)}\n`)
}

const setActive = async (id: string | undefined, active: boolean) => {
  const catalog = await readCatalog()
  const track = findTrack(catalog, id)
  track.active = active
  await writeCatalog(catalog)
  console.log(`  ${c.green('✓')} ${track.id} is now ${active ? 'active' : 'inactive'}${active && track.rightsStatus !== 'approved' ? c.amber(' (still pending rights)') : ''}`)
}

/** Deletes a pending track and its audio: for takes you listened to and discarded. */
const reject = async (args: string[]) => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { yes: { type: 'boolean', short: 'y', default: false } } })
  const catalog = await readCatalog()
  const track = findTrack(catalog, positionals[0])
  if (track.rightsStatus === 'approved') throw new CliError(`"${track.id}" is approved. To take it off air: pnpm tracks deactivate ${track.id}`)
  if (!values.yes && !(await confirm(`Delete ${track.id} and audio/${track.file}?`))) {
    console.log(c.dim('Not deleted. Re-run with --yes in non-interactive shells.'))
    return
  }
  await writeCatalog(catalog.filter((t) => t !== track))
  await rm(path.join(AUDIO_DIR, track.file), { force: true })
  console.log(`  ${c.green('✓')} rejected ${track.id}: removed from the catalog and audio/`)
}

const list = async () => {
  const catalog = await readCatalog()
  if (catalog.length === 0) {
    console.log(c.dim('Catalog is empty. Add a track: pnpm add-track ./song.mp3'))
    return
  }
  for (const t of catalog) {
    const state = isPlayable(t) ? c.green('ON AIR ') : t.rightsStatus === 'pending' ? c.amber('PENDING') : c.dim('OFF    ')
    const missing = existsSync(path.join(AUDIO_DIR, t.file)) ? '' : c.red(' (audio missing)')
    console.log(`${state}  ${t.id.padEnd(28)} ${formatDuration(t.duration).padStart(6)}  ${c.dim([...t.genres, ...t.moods].join(', '))}${missing}`)
  }
  const playable = catalog.filter(isPlayable).length
  console.log(c.dim(`\n${catalog.length} tracks · ${playable} on air`))
}

const HELP = `sudo.fm catalog

  pnpm add-track <file> [--title] [--genres a,b] [--moods a,b] [--bpm n] [--suno url]
                        [--preset id] [--plan pro] [--prompt "…"] [--id slug]
                        [--source cc-by|cc0] [--artist] [--source-url] [--license] [--license-url] [--notes "…"]
                        [--move] [--normalize] [--duration seconds]
  pnpm approve-track <id> [--notes "…"] [--yes]
  pnpm tracks list
  pnpm tracks activate <id>
  pnpm tracks deactivate <id>
  pnpm tracks reject <id> [--yes]      delete a pending track and its audio
  pnpm suno:batch | suno:import        see scripts/suno.ts
`

const main = async () => {
  const [command, ...rest] = process.argv.slice(2)
  switch (command) {
    case 'add':
      return add(rest)
    case 'approve':
      return approve(rest)
    case 'activate':
      return setActive(rest[0], true)
    case 'deactivate':
      return setActive(rest[0], false)
    case 'reject':
      return reject(rest)
    case 'list':
    case undefined:
      return list()
    default:
      console.log(HELP)
  }
}

runCli(main)
