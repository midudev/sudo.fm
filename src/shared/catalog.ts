import type { PublicTrack, Track } from './types.ts'

export const TRACK_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const AUDIO_FILE_PATTERN = /^[a-z0-9][a-z0-9.-]*\.(?:mp3|m4a|ogg)$/
export const MAX_TRACK_DURATION = 60 * 60

/** The only rule that decides whether a track reaches listeners. */
export const isPlayable = (track: Track): boolean =>
  track.rightsStatus === 'approved' && track.active === true

export const toPublicTrack = (track: Track, audioBase = '/audio/'): PublicTrack => ({
  id: track.id,
  title: track.title,
  ...(track.artist === undefined ? {} : { artist: track.artist }),
  src: `${audioBase}${track.file}`,
  duration: track.duration,
  createdAt: track.createdAt,
  genres: track.genres,
  moods: track.moods,
  ...(track.bpm === undefined ? {} : { bpm: track.bpm }),
  ...(track.license === undefined ? {} : { license: track.license }),
  ...(track.licenseUrl === undefined ? {} : { licenseUrl: track.licenseUrl }),
  ...(track.sourceUrl === undefined ? {} : { sourceUrl: track.sourceUrl }),
})

export const slugify = (input: string): string =>
  input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')

export const normalizeTags = (tags: Iterable<string>): string[] => {
  const out = new Set<string>()
  for (const tag of tags) {
    const slug = slugify(tag)
    if (slug) out.add(slug)
  }
  return [...out]
}

/** Returns a slug that is not in `taken`, appending `-2`, `-3`… if needed. */
export const uniqueSlug = (base: string, taken: ReadonlySet<string>): string => {
  const root = base || 'untitled'
  if (!taken.has(root)) return root
  for (let n = 2; ; n++) {
    const candidate = `${root}-${n}`
    if (!taken.has(candidate)) return candidate
  }
}

const isString = (value: unknown): value is string => typeof value === 'string'
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => isString(item) && TRACK_ID_PATTERN.test(item))

/**
 * Validates the raw JSON catalog. Throws with every problem found so a broken
 * catalog never reaches a deploy.
 */
export const parseCatalog = (data: unknown): Track[] => {
  if (!Array.isArray(data)) throw new Error('Catalog must be a JSON array of tracks')

  const problems: string[] = []
  const ids = new Set<string>()
  const files = new Set<string>()

  data.forEach((raw: unknown, index) => {
    const where = `track #${index}`
    if (typeof raw !== 'object' || raw === null) {
      problems.push(`${where}: must be an object`)
      return
    }
    const t = raw as Record<string, unknown>
    const label = isString(t.id) ? `"${t.id}"` : where

    if (!isString(t.id) || !TRACK_ID_PATTERN.test(t.id)) problems.push(`${label}: id must be a kebab-case slug`)
    else if (ids.has(t.id)) problems.push(`${label}: duplicated id`)
    else ids.add(t.id)

    if (!isString(t.title) || t.title.trim() === '') problems.push(`${label}: title is required`)
    if (!isString(t.file) || !AUDIO_FILE_PATTERN.test(t.file)) problems.push(`${label}: file must be a lowercase .mp3/.m4a/.ogg file name`)
    else if (files.has(t.file)) problems.push(`${label}: file is used by another track`)
    else files.add(t.file)

    if (typeof t.duration !== 'number' || !(t.duration > 0) || t.duration > MAX_TRACK_DURATION) problems.push(`${label}: duration must be seconds (0, ${MAX_TRACK_DURATION}]`)
    if (!isString(t.createdAt) || Number.isNaN(Date.parse(t.createdAt))) problems.push(`${label}: createdAt must be an ISO date`)
    if (!isStringArray(t.genres)) problems.push(`${label}: genres must be an array of kebab-case tags`)
    if (!isStringArray(t.moods)) problems.push(`${label}: moods must be an array of kebab-case tags`)
    if (t.bpm !== undefined && (typeof t.bpm !== 'number' || t.bpm < 30 || t.bpm > 250)) problems.push(`${label}: bpm must be a number between 30 and 250`)
    if (t.source !== 'suno' && t.source !== 'cc-by' && t.source !== 'cc0') problems.push(`${label}: source must be "suno", "cc-by" or "cc0"`)
    for (const key of ['artist', 'sourceUrl', 'license', 'licenseUrl', 'sunoUrl', 'sunoPlan', 'preset', 'prompt', 'rightsNotes', 'approvedAt'] as const) {
      if (t[key] !== undefined && !isString(t[key])) problems.push(`${label}: ${key} must be a string`)
    }
    if (t.preset !== undefined && isString(t.preset) && !TRACK_ID_PATTERN.test(t.preset)) problems.push(`${label}: preset must be a kebab-case id`)
    if (t.rightsStatus !== 'pending' && t.rightsStatus !== 'approved') problems.push(`${label}: rightsStatus must be "pending" or "approved"`)
    if (typeof t.active !== 'boolean') problems.push(`${label}: active must be a boolean`)
  })

  if (problems.length > 0) {
    throw new Error(`Invalid catalog/tracks.json:\n  - ${problems.join('\n  - ')}`)
  }
  return data as Track[]
}
