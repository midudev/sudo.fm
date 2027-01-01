/** Reads and writes `catalog/tracks.json` and `audio/`. Shared by the catalog CLIs. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { rmSync } from 'node:fs'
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

const QUIET = ['-hide_banner', '-loglevel', 'error', '-y']

/**
 * Encodes `source` as AAC-LC at ~128 kbps in an .m4a: a third smaller than a
 * 192 kbps MP3, sounds practically the same and plays in every browser. (Opus
 * saves a bit more, but Safari misreads its duration in Ogg and iOS only plays
 * it since 17.5 in WebM.) Cover art and tags are dropped, and the index goes
 * first so playback starts without reading the whole file.
 *
 * silice (macOS on Apple silicon) writes the .m4a because it splits the audio in
 * ~1 s chunks. ffmpeg makes them of up to 1 MB, and Safari waits for a whole
 * chunk before it plays: almost 4 s on a slow connection. So ffmpeg only decodes
 * what silice cannot read, and writes the final file when there is no silice.
 */
export const encodeAudio = (source: string, target: string, { normalize }: { normalize: boolean }) => {
  if (!hasSilice() && !hasFfmpeg()) throw new CliError('Encoding audio needs silice or ffmpeg installed (brew install ffmpeg)')
  const encode = (bin: string, input: string) => {
    const loudness = normalize ? ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] : []
    execFileSync(bin, [...QUIET, '-i', input, '-vn', ...loudness, '-ar', '44100', '-c:a', 'aac_at', '-b:a', '128k', '-map_metadata', '-1', '-movflags', '+faststart', target])
  }
  if (!hasSilice()) return encode('ffmpeg', source)
  try {
    encode('silice', source)
  } catch (error) {
    if (!hasFfmpeg()) throw error
    console.warn('silice could not read the file, decoding it with ffmpeg first')
    const wav = `${target}.wav`
    try {
      execFileSync('ffmpeg', [...QUIET, '-i', source, '-vn', '-c:a', 'pcm_s24le', wav])
      encode('silice', wav)
    } finally {
      rmSync(wav, { force: true })
    }
  }
}

export const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`

export interface NewTrack {
  title: string
  artist?: string | undefined
  genres: string[]
  moods: string[]
  bpm?: number | undefined
  source?: Track['source'] | undefined
  sourceUrl?: string | undefined
  license?: string | undefined
  licenseUrl?: string | undefined
  /** Where the rights come from: credit line, album, changes made to the audio. */
  notes?: string | undefined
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
 * Encodes `source` into `audio/<id>.<hash>.m4a` and appends it to the catalog as
 * `pending`. An .m4a that needs no normalizing is copied as is: encoding it
 * again would only lose quality.
 */
export const addTrack = async (source: string, meta: NewTrack, options: { normalize: boolean; move: boolean }) => {
  const ext = path.extname(source).toLowerCase()
  if (!AUDIO_EXTENSIONS.has(ext)) throw new CliError(`Unsupported format "${ext}". Use .mp3, .m4a or .ogg.`)
  const catalog = await readCatalog()
  const hash = await contentHash(source)
  const duplicate = findDuplicate(catalog, hash)
  if (duplicate) throw new CliError(`This audio is already in the catalog as "${duplicate.id}".`)

  const taken = new Set(catalog.map((t) => t.id))
  const id = meta.id ? slugify(meta.id) : uniqueSlug(slugify(meta.title), taken)
  if (taken.has(id)) throw new CliError(`Id "${id}" already exists`)

  // The hash makes audio URLs immutable.
  await mkdir(AUDIO_DIR, { recursive: true })
  const file = `${id}.${hash}.m4a`
  if (!AUDIO_FILE_PATTERN.test(file)) throw new CliError(`Generated file name "${file}" is invalid`)
  const target = path.join(AUDIO_DIR, file)

  if (options.normalize || ext !== '.m4a') {
    encodeAudio(source, target, { normalize: options.normalize })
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
    ...(meta.artist ? { artist: meta.artist } : {}),
    file,
    duration: Math.round(duration * 10) / 10,
    createdAt: new Date().toISOString(),
    genres: meta.genres,
    moods: meta.moods,
    ...(meta.bpm === undefined ? {} : { bpm: meta.bpm }),
    source: meta.source ?? 'suno',
    ...(meta.sourceUrl ? { sourceUrl: meta.sourceUrl } : {}),
    ...(meta.license ? { license: meta.license } : {}),
    ...(meta.licenseUrl ? { licenseUrl: meta.licenseUrl } : {}),
    ...(meta.sunoUrl ? { sunoUrl: meta.sunoUrl } : {}),
    ...(meta.plan ? { sunoPlan: meta.plan } : {}),
    ...(meta.preset ? { preset: meta.preset } : {}),
    ...(meta.prompt ? { prompt: meta.prompt.trim() } : {}),
    // Never assume rights: a human approves each track explicitly.
    rightsStatus: 'pending',
    ...(meta.notes ? { rightsNotes: meta.notes } : {}),
    active: true,
  }

  await writeCatalog([...catalog, track])
  return { track, size }
}
