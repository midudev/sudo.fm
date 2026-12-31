/** Reads and writes `catalog/tracks.json` and `audio/`. Shared by the catalog CLIs. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { AUDIO_FILE_PATTERN, parseCatalog, slugify, uniqueSlug } from '../src/shared/catalog.ts'
import type { Track } from '../src/shared/types.ts'
import { CliError } from './cli.ts'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const CATALOG = path.join(ROOT, 'catalog', 'tracks.json')
export const AUDIO_DIR = path.join(ROOT, 'audio')
const MAX_ASSET_BYTES = 25 * 1024 * 1024
export const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.ogg'])

export const readCatalog = async (): Promise<Track[]> => parseCatalog(JSON.parse(await readFile(CATALOG, 'utf8')))

export const writeCatalog = async (tracks: Track[]) => {
  parseCatalog(tracks) // never write an invalid catalog
  await writeFile(CATALOG, `${JSON.stringify(tracks, null, 2)}\n`)
}

export const contentHash = async (file: string) => createHash('sha256').update(await readFile(file)).digest('hex').slice(0, 8)

/** The track whose audio came from the same source file, if any. */
export const findDuplicate = (catalog: Track[], hash: string) => catalog.find((t) => t.file.includes(`.${hash}.`))

export const audioDuration = async (file: string): Promise<number | null> => {
  try {
    const { parseFile } = await import('music-metadata')
    const { format } = await parseFile(file, { duration: true })
    if (format.duration && Number.isFinite(format.duration)) return format.duration
  } catch {
    // fall through to ffprobe
  }
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' })
    const seconds = Number(out.trim())
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null
  } catch {
    return null
  }
}

const hasBin = (bin: string) => {
  try {
    execFileSync(bin, ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

export const hasFfmpeg = () => hasBin('ffmpeg')
export const hasSilice = () => hasBin('silice')

/** Same command for both: silice (macOS on Apple silicon) is faster, ffmpeg is the fallback. */
const normalizeAudio = (source: string, target: string) => {
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', source, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '192k', '-map_metadata', '-1', target]
  if (hasSilice()) {
    try {
      execFileSync('silice', args)
      return
    } catch (error) {
      if (!hasFfmpeg()) throw error
      console.warn('silice could not normalize the file, trying ffmpeg')
    }
  }
  execFileSync('ffmpeg', args)
}

export const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`

export interface NewTrack {
  title: string
  genres: string[]
  moods: string[]
  bpm?: number | undefined
  sunoUrl?: string | undefined
  plan?: string | undefined
  preset?: string | undefined
  prompt?: string | undefined
  /** Defaults to a unique slug of the title. */
  id?: string | undefined
  /** Seconds. Read from the file when missing. */
  duration?: number | undefined
}

/**
 * Copies (or moves / normalizes) `source` into `audio/<id>.<hash>.<ext>` and
 * appends it to the catalog as `pending`.
 */
export const addTrack = async (source: string, meta: NewTrack, options: { normalize: boolean; move: boolean }) => {
  const ext = path.extname(source).toLowerCase()
  if (!AUDIO_EXTENSIONS.has(ext)) throw new CliError(`Unsupported format "${ext}". Use .mp3 (recommended), .m4a or .ogg.`)
  const catalog = await readCatalog()
  const hash = await contentHash(source)
  const duplicate = findDuplicate(catalog, hash)
  if (duplicate) throw new CliError(`This audio is already in the catalog as "${duplicate.id}".`)

  const taken = new Set(catalog.map((t) => t.id))
  const id = meta.id ? slugify(meta.id) : uniqueSlug(slugify(meta.title), taken)
  if (taken.has(id)) throw new CliError(`Id "${id}" already exists`)

  // The hash makes audio URLs immutable.
  await mkdir(AUDIO_DIR, { recursive: true })
  if (options.normalize && !hasSilice() && !hasFfmpeg()) throw new CliError('--normalize needs silice or ffmpeg installed (brew install ffmpeg)')
  const file = `${id}.${hash}${options.normalize ? '.mp3' : ext}`
  if (!AUDIO_FILE_PATTERN.test(file)) throw new CliError(`Generated file name "${file}" is invalid`)
  const target = path.join(AUDIO_DIR, file)

  if (options.normalize) {
    normalizeAudio(source, target)
    if (options.move) await rm(source)
  } else if (options.move) {
    await rename(source, target).catch(async () => {
      await copyFile(source, target)
      await rm(source)
    })
  } else {
    await copyFile(source, target)
  }

  const { size } = await stat(target)
  if (size > MAX_ASSET_BYTES) {
    await rm(target)
    throw new CliError(`${(size / 1048576).toFixed(1)} MiB is over the 25 MiB Static Assets limit. Re-export at a lower bitrate or see README → "Audio > 25 MiB".`)
  }

  const duration = meta.duration ?? (await audioDuration(target))
  if (!duration) {
    await rm(target)
    throw new CliError('Could not read the duration. Pass it in seconds with --duration 184')
  }

  const track: Track = {
    id,
    title: meta.title,
    file,
    duration: Math.round(duration * 10) / 10,
    createdAt: new Date().toISOString(),
    genres: meta.genres,
    moods: meta.moods,
    ...(meta.bpm === undefined ? {} : { bpm: meta.bpm }),
    source: 'suno',
    ...(meta.sunoUrl ? { sunoUrl: meta.sunoUrl } : {}),
    ...(meta.plan ? { sunoPlan: meta.plan } : {}),
    ...(meta.preset ? { preset: meta.preset } : {}),
    ...(meta.prompt ? { prompt: meta.prompt.trim() } : {}),
    // Never assume rights: a human approves each track explicitly.
    rightsStatus: 'pending',
    active: true,
  }

  await writeCatalog([...catalog, track])
  return { track, size }
}
