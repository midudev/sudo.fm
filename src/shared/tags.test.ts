import { describe, expect, it } from 'bun:test'
import { analyzeTags, groupMetrics, tagInsights, twoProportionZ, type TaggedTrack } from './tags.ts'
import type { TrackStats } from './types.ts'

const stats = (starts: number, listenRatio: number, skips30: number, duration = 200): TrackStats => ({
  impressions: starts, starts, sessions: starts, validPlays: starts - skips30, listenSeconds: starts * duration * listenRatio,
  skips10: Math.round(skips30 / 2), skips30, completions: Math.round(starts * listenRatio * 0.6), replays: 0, likes: 0, unlikes: 0, duration,
})

const catalog: TaggedTrack[] = [
  { genres: ['jazz-hop', 'rhodes'], moods: ['late-night'], preset: 'midnight-rhodes', stats: stats(400, 0.84, 40) },
  { genres: ['jazz-hop', 'rhodes'], moods: ['rainy'], preset: 'midnight-rhodes', stats: stats(400, 0.82, 44) },
  { genres: ['boom-bap'], moods: ['late-night'], stats: stats(400, 0.6, 120) },
  { genres: ['boom-bap', 'piano'], moods: ['rainy'], stats: stats(400, 0.62, 110) },
]

describe('groupMetrics', () => {
  it('computes listen ratio weighted by plays and duration', () => {
    const metrics = groupMetrics([
      { genres: [], moods: [], stats: stats(100, 1, 0, 100) },
      { genres: [], moods: [], stats: stats(100, 0, 100, 300) },
    ])
    // 100·100 listened of 100·100 + 100·300 expected.
    expect(metrics.listenRatio).toBeCloseTo(0.25)
    expect(metrics.skipRate).toBeCloseTo(0.5)
  })
})

describe('analyzeTags', () => {
  const rows = analyzeTags(catalog)
  const row = (tag: string) => rows.find((r) => r.tag === tag)!

  it('aggregates genres, moods, presets and tag pairs', () => {
    expect(row('rhodes').tracks).toBe(2)
    expect(row('late-night').kind).toBe('mood')
    expect(row('preset:midnight-rhodes').kind).toBe('preset')
    expect(row('jazz-hop + rhodes').kind).toBe('combo')
  })

  it('compares each tag with the rest of the catalog', () => {
    expect(row('rhodes').skipRate).toBeLessThan(row('rhodes').rest.skipRate)
    expect(row('boom-bap').listenRatio).toBeLessThan(row('boom-bap').rest.listenRatio)
  })

  it('skips pairs that only appear in one track', () => {
    expect(rows.find((r) => r.tag === 'boom-bap + piano')).toBeUndefined()
  })
})

describe('tagInsights', () => {
  it('surfaces significant differences, e.g. "boom-bap: more skips"', () => {
    const insights = tagInsights(analyzeTags(catalog))
    const skip = insights.find((i) => i.tag === 'boom-bap' && i.metric === 'skipRate')
    expect(skip).toBeDefined()
    expect(skip!.better).toBe(false)
    expect(skip!.relative).toBeGreaterThan(1)
  })

  it('reports each split of the catalog once (rhodes ≡ jazz-hop ≡ not boom-bap)', () => {
    const insights = tagInsights(analyzeTags(catalog), { limit: 50 })
    expect(insights.filter((i) => i.metric === 'skipRate')).toHaveLength(2)
  })

  it('ignores differences without enough data', () => {
    const tiny: TaggedTrack[] = [
      { genres: ['a'], moods: [], stats: stats(10, 0.9, 0) },
      { genres: ['b'], moods: [], stats: stats(10, 0.3, 6) },
    ]
    expect(tagInsights(analyzeTags(tiny))).toEqual([])
  })
})

describe('twoProportionZ', () => {
  it('is ~0 for equal proportions and large for clear differences', () => {
    expect(twoProportionZ(0.2, 1000, 0.2, 1000)).toBeCloseTo(0)
    expect(Math.abs(twoProportionZ(0.1, 1000, 0.3, 1000))).toBeGreaterThan(5)
  })
})
