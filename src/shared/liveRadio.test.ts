import { describe, expect, it } from 'bun:test'
import { buildLiveOrder, computeLivePosition } from './liveRadio.ts'
import type { PublicTrack } from './types.ts'

const track = (id: string, duration: number, genres: string[] = ['lofi']): PublicTrack => ({
  id,
  title: id,
  src: `/audio/${id}.m4a`,
  duration,
  createdAt: '2027-01-01',
  genres,
  moods: ['focus'],
})

const tracks = [track('a', 120), track('b', 180), track('c', 90), track('d', 150)]

describe('liveRadio', () => {
  it('produces the exact same order regardless of input array order', () => {
    const order1 = buildLiveOrder(tracks, 'all', 20_000).map((t) => t.id)
    const order2 = buildLiveOrder([...tracks].reverse(), 'all', 20_000).map((t) => t.id)
    expect(order1).toEqual(order2)
  })

  it('keeps two listeners synced to the same track and second', () => {
    const now = 1_750_000_000_000
    const a = computeLivePosition(tracks, 'all', now)
    const b = computeLivePosition([...tracks].reverse(), 'all', now)
    expect(a?.track.id).toBe(b?.track.id)
    expect(a?.offset).toBe(b?.offset)
  })

  it('advances across track boundaries smoothly', () => {
    const now = 1_750_000_000_000
    const first = computeLivePosition(tracks, 'all', now)!
    const nextMs = now + Math.ceil((first.track.duration - first.offset + 5) * 1000)
    const second = computeLivePosition(tracks, 'all', nextMs)!
    expect(second.track.id).not.toBe(first.track.id)
    expect(second.offset).toBeGreaterThanOrEqual(4)
  })

  it('returns null for empty catalogs', () => {
    expect(computeLivePosition([], 'all', 1000)).toBeNull()
  })
})
