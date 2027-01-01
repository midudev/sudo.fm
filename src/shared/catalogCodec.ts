/**
 * Compact form of the catalog for the client bundle.
 *
 * Hundreds of tracks repeat the same artists, tags and dates, so they travel
 * as columns that point to small dictionaries: less than half the bytes of the
 * plain list. Only what the radio needs is included: licenses and sources are
 * for the credits, which are resolved at build time.
 */
import { slugify } from './catalog.ts'
import type { PublicTrack } from './types.ts'

export type RadioTrack = Pick<PublicTrack, 'id' | 'title' | 'artist' | 'src' | 'duration' | 'createdAt' | 'genres' | 'moods'>

export interface PackedCatalog {
  base: string
  titles: string[]
  /** Only the ids that cannot be derived from the title, by position. */
  ids: Record<number, string>
  /** The content hash of each file, or the whole file name if it follows another pattern. */
  files: string[]
  durations: number[]
  /** -1 when the track has no artist. */
  artist: number[]
  artists: string[]
  /** Day it was added: the ranking measures novelty in days. */
  day: number[]
  days: string[]
  genre: number[]
  genres: string[]
  mood: number[]
  moods: string[]
}

const HASHED = /^(.+)\.([0-9a-f]{8})\.m4a$/

const createDictionary = () => {
  const index = new Map<string, number>()
  return {
    values: () => [...index.keys()],
    add: (value: string): number => {
      const at = index.get(value) ?? index.size
      index.set(value, at)
      return at
    },
  }
}

export const packCatalog = (tracks: readonly PublicTrack[], base: string): PackedCatalog => {
  const artists = createDictionary()
  const days = createDictionary()
  const genres = createDictionary()
  const moods = createDictionary()
  const ids: Record<number, string> = {}

  const files = tracks.map(({ id, src }) => {
    const file = src.slice(base.length)
    const match = HASHED.exec(file)
    return match?.[1] === id ? match[2]! : file
  })
  tracks.forEach(({ id, title }, i) => {
    if (slugify(title) !== id) ids[i] = id
  })

  return {
    base,
    titles: tracks.map((t) => t.title),
    ids,
    files,
    durations: tracks.map((t) => t.duration),
    artist: tracks.map((t) => (t.artist === undefined ? -1 : artists.add(t.artist))),
    artists: artists.values(),
    day: tracks.map((t) => days.add(new Date(t.createdAt).toISOString().slice(0, 10))),
    days: days.values(),
    genre: tracks.map((t) => genres.add(t.genres.join(' '))),
    genres: genres.values(),
    mood: tracks.map((t) => moods.add(t.moods.join(' '))),
    moods: moods.values(),
  }
}

const splitTags = (tags: string): string[] => (tags === '' ? [] : tags.split(' '))

export const unpackCatalog = (packed: PackedCatalog): RadioTrack[] => {
  const genres = packed.genres.map(splitTags)
  const moods = packed.moods.map(splitTags)

  return packed.titles.map((title, i) => {
    const id = packed.ids[i] ?? slugify(title)
    const file = packed.files[i]!
    const artist = packed.artists[packed.artist[i]!]
    return {
      id,
      title,
      ...(artist === undefined ? {} : { artist }),
      src: `${packed.base}${file.includes('.') ? file : `${id}.${file}.m4a`}`,
      duration: packed.durations[i]!,
      createdAt: packed.days[packed.day[i]!]!,
      genres: genres[packed.genre[i]!]!,
      moods: moods[packed.mood[i]!]!,
    }
  })
}
