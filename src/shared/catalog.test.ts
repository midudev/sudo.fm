import { describe, expect, it } from 'bun:test'
import { isPlayable, normalizeTags, parseCatalog, slugify, toPublicTrack, uniqueSlug } from './catalog.ts'
import type { Track } from './types.ts'

const track = (overrides: Partial<Track> = {}): Track => ({
  id: 'night-shift',
  title: 'Night Shift',
  file: 'night-shift.3f9a2c1d.mp3',
  duration: 184.2,
  createdAt: '2026-10-01T22:00:00.000Z',
  genres: ['lofi', 'jazz-hop'],
  moods: ['late-night'],
  source: 'suno',
  rightsStatus: 'pending',
  active: true,
  ...overrides,
})

describe('isPlayable', () => {
  it('requires approved rights AND active', () => {
    expect(isPlayable(track({ rightsStatus: 'approved', active: true }))).toBe(true)
    expect(isPlayable(track({ rightsStatus: 'pending', active: true }))).toBe(false)
    expect(isPlayable(track({ rightsStatus: 'approved', active: false }))).toBe(false)
  })
})

describe('toPublicTrack', () => {
  it('only exposes public fields', () => {
    const pub = toPublicTrack(
      track({
        artist: 'Purrple Cat',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        sourceUrl: 'https://lofi.free/',
        sunoUrl: 'https://suno.com/song/x',
        rightsNotes: 'private',
        prompt: 'secret sauce',
      }),
    )
    expect(pub).toEqual({
      id: 'night-shift',
      title: 'Night Shift',
      artist: 'Purrple Cat',
      src: '/audio/night-shift.3f9a2c1d.mp3',
      duration: 184.2,
      createdAt: '2026-10-01T22:00:00.000Z',
      genres: ['lofi', 'jazz-hop'],
      moods: ['late-night'],
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      sourceUrl: 'https://lofi.free/',
    })
  })
})

describe('slugs and tags', () => {
  it('creates stable kebab-case slugs', () => {
    expect(slugify('Night Shift')).toBe('night-shift')
    expect(slugify('  Café — 3AM / Rain!! ')).toBe('cafe-3am-rain')
    expect(slugify('Ñandú')).toBe('nandu')
  })

  it('avoids collisions', () => {
    expect(uniqueSlug('night-shift', new Set(['night-shift', 'night-shift-2']))).toBe('night-shift-3')
    expect(uniqueSlug('', new Set())).toBe('untitled')
  })

  it('normalises tags', () => {
    expect(normalizeTags(['Lo-Fi', 'jazz hop', 'lo-fi', ' '])).toEqual(['lo-fi', 'jazz-hop'])
  })
})

describe('parseCatalog', () => {
  it('accepts a valid catalog', () => {
    expect(parseCatalog([track()])).toHaveLength(1)
  })

  it('reports every problem at once', () => {
    const run = () =>
      parseCatalog([
        track(),
        track({ file: 'other.mp3' }),
        track({ id: 'Bad Id', file: 'x.wav', rightsStatus: 'yes' as never, duration: -1 }),
      ])
    expect(run).toThrow(/duplicated id/)
    expect(run).toThrow(/kebab-case slug/)
    expect(run).toThrow(/\.mp3/)
    expect(run).toThrow(/rightsStatus/)
    expect(run).toThrow(/duration/)
  })

  it('rejects a non-array', () => {
    expect(() => parseCatalog({})).toThrow()
  })
})
