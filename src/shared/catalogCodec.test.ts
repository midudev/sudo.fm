import { describe, expect, it } from 'bun:test'
import catalog from '../../catalog/tracks.json'
import { isPlayable, parseCatalog, toPublicTrack } from './catalog.ts'
import { packCatalog, unpackCatalog } from './catalogCodec.ts'
import type { PublicTrack } from './types.ts'

const roundTrip = (tracks: PublicTrack[], base = '/audio/') =>
  unpackCatalog(JSON.parse(JSON.stringify(packCatalog(tracks, base))))

const track = (overrides: Partial<PublicTrack> = {}): PublicTrack => ({
  id: 'night-shift',
  title: 'Night Shift',
  src: '/audio/night-shift.3f9a2c1d.m4a',
  duration: 184.2,
  createdAt: '2026-10-01T22:00:00.000Z',
  genres: ['lofi', 'jazz-hop'],
  moods: [],
  ...overrides,
})

describe('catalog codec', () => {
  it('gives back every track of the real catalog', () => {
    const tracks = parseCatalog(catalog).filter(isPlayable).map((t) => toPublicTrack(t))
    const expected = tracks.map(({ id, title, artist, src, duration, createdAt, genres, moods }) => ({
      id,
      title,
      ...(artist === undefined ? {} : { artist }),
      src,
      duration,
      createdAt: createdAt.slice(0, 10),
      genres,
      moods,
    }))
    expect(roundTrip(tracks)).toEqual(expected)
  })

  it('keeps ids and file names that follow no pattern', () => {
    const odd = track({ id: 'night-shift-2', src: 'https://cdn.example.com/other-name.m4a' })
    expect(roundTrip([track(), odd], 'https://cdn.example.com/')[1]).toMatchObject({ id: 'night-shift-2', src: 'https://cdn.example.com/other-name.m4a' })
    expect(roundTrip([odd], 'https://cdn.example.com/')[0]!.moods).toEqual([])
  })

  it('packs only the hash of an .m4a, and the whole name of any other format', () => {
    const mp3 = track({ src: '/audio/night-shift.3f9a2c1d.mp3' })
    expect(packCatalog([track(), mp3], '/audio/').files).toEqual(['3f9a2c1d', 'night-shift.3f9a2c1d.mp3'])
    expect(roundTrip([mp3])[0]!.src).toBe('/audio/night-shift.3f9a2c1d.mp3')
  })

  it('leaves out the artist only when there is none', () => {
    const [anonymous, named] = roundTrip([track(), track({ artist: 'Purrple Cat' })])
    expect(anonymous).not.toHaveProperty('artist')
    expect(named!.artist).toBe('Purrple Cat')
  })
})
