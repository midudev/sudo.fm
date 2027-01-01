import { describe, expect, it } from 'bun:test'
import {
  DEFAULT_RANKING_CONFIG,
  assessTrack,
  catalogMeanScore,
  eligibleCandidates,
  estimatePriors,
  newTrackBonus,
  pickNextTrack,
  scoreTrack,
  smoothRate,
  type Candidate,
  type RankingConfig,
} from './ranking.ts'
import type { TrackStats } from './types.ts'

const NOW = Date.parse('2026-10-07T00:00:00Z')
const DAY = 86_400_000

const stats = (partial: Partial<TrackStats> = {}): TrackStats => ({
  impressions: 0, starts: 0, sessions: 0, validPlays: 0, listenSeconds: 0, skips10: 0,
  skips30: 0, completions: 0, replays: 0, likes: 0, unlikes: 0, duration: 200, ...partial,
})

/** A track with `starts` plays where each play listened `ratio` of it. */
const played = (starts: number, ratio: number, extra: Partial<TrackStats> = {}): TrackStats =>
  stats({ starts, sessions: starts, listenSeconds: starts * 200 * ratio, ...extra })

/** Deterministic PRNG (mulberry32). */
const seeded = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const candidate = (id: string, s: TrackStats, ageDays = 60): Candidate => ({
  id,
  createdAt: new Date(NOW - ageDays * DAY).toISOString(),
  stats: s,
})

const countPicks = (candidates: Candidate[], runs: number, options: Parameters<typeof pickNextTrack>[1] = {}) => {
  const random = seeded(42)
  const counts = new Map<string, number>()
  const modes = { exploit: 0, explore: 0 }
  for (let i = 0; i < runs; i++) {
    const pick = pickNextTrack(candidates, { now: NOW, random, ...options })!
    counts.set(pick.id, (counts.get(pick.id) ?? 0) + 1)
    modes[pick.mode]++
  }
  return { counts, modes }
}

describe('smoothRate', () => {
  it('returns the prior mean with no data', () => {
    expect(smoothRate(0, 0, { mean: 0.3, strength: 10 })).toBeCloseTo(0.3)
  })

  it('converges to the observed rate as data grows', () => {
    expect(smoothRate(900, 1000, { mean: 0.3, strength: 10 })).toBeCloseTo(0.897, 2)
  })

  it('does not let 1/1 beat 500/1000', () => {
    const prior = DEFAULT_RANKING_CONFIG.defaultPriors.like
    expect(smoothRate(1, 1, prior)).toBeLessThan(smoothRate(500, 1000, prior))
  })
})

describe('scoreTrack', () => {
  it('is bounded to [0, 1]', () => {
    const perfect = stats({ starts: 10_000, sessions: 10_000, listenSeconds: 10_000 * 200, completions: 10_000, likes: 10_000, replays: 10_000 })
    const awful = stats({ starts: 10_000, sessions: 10_000, skips10: 10_000, skips30: 10_000 })
    expect(scoreTrack(perfect)).toBeLessThanOrEqual(1)
    expect(scoreTrack(perfect)).toBeGreaterThan(0.9)
    expect(scoreTrack(awful)).toBeGreaterThanOrEqual(0)
    expect(scoreTrack(awful)).toBeLessThan(0.15)
  })

  it('scores an unknown track as average-ish, not as good or bad', () => {
    const unknown = scoreTrack(stats())
    expect(unknown).toBeGreaterThan(0.35)
    expect(unknown).toBeLessThan(0.65)
  })

  it('rewards high listen ratio and penalises skips', () => {
    const loved = played(300, 0.9, { completions: 250, skips10: 5, skips30: 10 })
    const skipped = played(300, 0.2, { completions: 10, skips10: 150, skips30: 220 })
    expect(scoreTrack(loved)).toBeGreaterThan(scoreTrack(skipped) + 0.3)
  })

  it('does not reward raw play counts: same rates, different volume ⇒ ~same score', () => {
    const small = played(200, 0.8, { completions: 120, skips30: 20, likes: 10 })
    const big = played(20_000, 0.8, { completions: 12_000, skips30: 2_000, likes: 1_000 })
    expect(Math.abs(scoreTrack(small) - scoreTrack(big))).toBeLessThan(0.02)
  })

  it('1 like from 1 listener is not better than 500 likes from 1000 listeners', () => {
    const lucky = played(1, 1, { likes: 1, completions: 1 })
    const proven = played(1000, 0.85, { likes: 500, completions: 800 })
    expect(scoreTrack(lucky)).toBeLessThan(scoreTrack(proven))
  })

  it('a lucky start barely moves the score; a consistent record does', () => {
    const base = scoreTrack(stats())
    const lucky = scoreTrack(played(3, 1, { completions: 3, likes: 2 }))
    const consistent = scoreTrack(played(400, 0.95, { completions: 380, likes: 120 }))
    expect(lucky - base).toBeLessThan(consistent - base)
    expect(lucky - base).toBeLessThan(0.1)
  })

  it('weights are easy to change', () => {
    const track = played(300, 0.9, { likes: 0 })
    const likesOnly: RankingConfig = {
      ...DEFAULT_RANKING_CONFIG,
      weights: { listen: 0, completion: 0, like: 1, replay: 0, skip: 0 },
    }
    expect(scoreTrack(track, { config: likesOnly })).toBeLessThan(scoreTrack(track))
  })

  it('clamps impossible client data (listen time > plays × duration)', () => {
    const inflated = stats({ starts: 10, sessions: 10, listenSeconds: 10 ** 9 })
    const real = played(10, 1)
    expect(scoreTrack(inflated)).toBeCloseTo(scoreTrack(real), 5)
  })
})

describe('estimatePriors', () => {
  it('falls back to the defaults without data', () => {
    expect(estimatePriors([])).toEqual(DEFAULT_RANKING_CONFIG.defaultPriors)
  })

  it('moves towards the catalog averages as data accumulates', () => {
    const catalog = Array.from({ length: 10 }, () => played(1000, 0.8))
    const priors = estimatePriors(catalog)
    expect(priors.listen.mean).toBeGreaterThan(0.75)
    expect(priors.listen.strength).toBe(DEFAULT_RANKING_CONFIG.defaultPriors.listen.strength)
  })
})

describe('newTrackBonus', () => {
  it('is maximal on day 0 and halves every half-life', () => {
    const { newTrackBonus: max, newTrackHalfLifeDays: half } = DEFAULT_RANKING_CONFIG
    expect(newTrackBonus(new Date(NOW).toISOString(), NOW)).toBeCloseTo(max)
    expect(newTrackBonus(new Date(NOW - half * DAY).toISOString(), NOW)).toBeCloseTo(max / 2)
    expect(newTrackBonus(new Date(NOW - 10 * half * DAY).toISOString(), NOW)).toBeLessThan(max / 500)
  })
})

describe('eligibleCandidates', () => {
  const tracks = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id }))

  it('never returns the current track or the latest 75 % of the pool', () => {
    const ids = eligibleCandidates(tracks, { current: 'g', recent: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }).map((t) => t.id)
    expect(ids).toEqual(['a', 'b'])
  })

  it('lets the oldest plays come back', () => {
    const ids = eligibleCandidates(tracks, { current: 'g', recent: ['a', 'b', 'c', 'd', 'e', 'f'] }).map((t) => t.id)
    expect(ids).toEqual(['a'])
  })

  it('ignores plays from other channels', () => {
    const ids = eligibleCandidates(tracks, { current: 'x', recent: ['a', 'b', 'v', 'w', 'x', 'y', 'z'] }).map((t) => t.id)
    expect(ids).toEqual(['c', 'd', 'e', 'f', 'g'])
  })

  it('relaxes the recent rule for tiny catalogs but still avoids the current track', () => {
    const small = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const ids = eligibleCandidates(small, { current: 'a', recent: ['a', 'b', 'c'] }).map((t) => t.id)
    expect(ids).toEqual(['b', 'c'])
  })

  it('returns the current track when it is the only one', () => {
    expect(eligibleCandidates([{ id: 'a' }], { current: 'a', recent: ['a'] }).map((t) => t.id)).toEqual(['a'])
  })

  it('never returns excluded (failed) tracks', () => {
    expect(eligibleCandidates(tracks, { exclude: ['a', 'b', 'c', 'd', 'e', 'f'] }).map((t) => t.id)).toEqual(['g'])
    expect(eligibleCandidates([{ id: 'a' }], { exclude: ['a'] })).toEqual([])
  })
})

describe('pickNextTrack', () => {
  it('returns null with an empty catalog', () => {
    expect(pickNextTrack([])).toBeNull()
  })

  it('plays 75 % of a large catalog before repeating anything', () => {
    const candidates = Array.from({ length: 200 }, (_, i) => candidate(`t${i}`, i < 5 ? played(500, 0.95, { completions: 450, likes: 80 }) : played(100, 0.5)))
    const recent: string[] = []
    for (let n = 0; n < 600; n++) {
      const { id } = pickNextTrack(candidates, { current: recent.at(-1) ?? null, recent })!
      expect(recent.slice(-150)).not.toContain(id)
      recent.push(id)
    }
  })

  it('never picks one of the tracks just played', () => {
    const candidates = 'abcdefghij'.split('').map((id) => candidate(id, played(100, 0.7)))
    const recent = ['a', 'b', 'c', 'd', 'e']
    const { counts } = countPicks(candidates, 2000, { recent, current: 'e' })
    for (const id of recent) expect(counts.get(id) ?? 0).toBe(0)
  })

  it('explores roughly 20 % of the time', () => {
    const candidates = 'abcdefghij'.split('').map((id) => candidate(id, played(100, 0.7)))
    const { modes } = countPicks(candidates, 5000)
    expect(modes.explore / 5000).toBeGreaterThan(0.17)
    expect(modes.explore / 5000).toBeLessThan(0.23)
  })

  it('favours tracks that perform well…', () => {
    const candidates = [
      candidate('great', played(500, 0.92, { completions: 450, likes: 60 })),
      candidate('ok', played(500, 0.6, { completions: 200, skips30: 100 })),
      candidate('bad', played(500, 0.25, { completions: 20, skips10: 250, skips30: 350 })),
    ]
    const { counts } = countPicks(candidates, 5000)
    expect(counts.get('great')!).toBeGreaterThan(counts.get('ok')!)
    expect(counts.get('ok')!).toBeGreaterThan(counts.get('bad')!)
  })

  it('…but systematically skipped tracks still appear (rarely), so they can recover', () => {
    const candidates = [
      candidate('great', played(500, 0.92, { completions: 450 })),
      candidate('bad', played(500, 0.25, { skips10: 250, skips30: 350 })),
    ]
    const { counts } = countPicks(candidates, 5000)
    const badShare = (counts.get('bad') ?? 0) / 5000
    expect(badShare).toBeGreaterThan(0.01)
    expect(badShare).toBeLessThan(0.2)
  })

  it('gives new tracks with no data a real chance', () => {
    const veterans = 'abcdefgh'.split('').map((id) => candidate(id, played(800, 0.8, { completions: 500 })))
    const fresh = candidate('fresh', stats(), 0)
    const { counts } = countPicks([...veterans, fresh], 5000)
    // Uniform would be 1/9 ≈ 11 %; exploration + bonus should do better.
    expect((counts.get('fresh') ?? 0) / 5000).toBeGreaterThan(0.15)
  })

  it('stops favouring a new track once it is proven bad', () => {
    const veterans = 'abcdefgh'.split('').map((id) => candidate(id, played(800, 0.8, { completions: 500 })))
    const freshBad = candidate('fresh', played(200, 0.2, { skips10: 120, skips30: 170 }), 1)
    const { counts } = countPicks([...veterans, freshBad], 5000)
    expect((counts.get('fresh') ?? 0) / 5000).toBeLessThan(0.08)
  })

  it('a track that was lucky early regresses to the mean once it has real data', () => {
    const average = { completions: 420, likes: 40 }
    const others = 'abcd'.split('').map((id) => candidate(id, played(600, 0.82, average)))
    // 4 perfect plays + 600 ordinary ones: the early luck is diluted.
    const lucky = candidate('lucky', played(604, (4 + 600 * 0.82) / 604, { completions: 424, likes: 44 }))
    const { counts } = countPicks([lucky, ...others], 5000)
    expect((counts.get('lucky') ?? 0) / 5000).toBeLessThan(0.26)
    expect((counts.get('lucky') ?? 0) / 5000).toBeGreaterThan(0.14)
  })

  it('works with a single-track catalog', () => {
    expect(pickNextTrack([candidate('only', stats())], { current: 'only', recent: ['only'] })).toEqual({ id: 'only', mode: 'exploit' })
  })
})

describe('assessTrack', () => {
  const average = played(400, 0.6, { completions: 140, skips10: 40, skips30: 100, likes: 16 })
  const catalog = [average, average, average, average]
  const priors = estimatePriors(catalog)
  const meanScore = catalogMeanScore(catalog, { priors })
  const old = new Date(NOW - 60 * DAY).toISOString()

  it('labels tracks without enough data as NEW or LEARNING', () => {
    expect(assessTrack(played(5, 0.1), new Date(NOW - DAY).toISOString(), { priors, meanScore, now: NOW }).status).toBe('NEW')
    expect(assessTrack(played(10, 0.1), old, { priors, meanScore, now: NOW }).status).toBe('LEARNING')
  })

  it('never flags retirement with 5 or 10 plays, however bad', () => {
    for (const starts of [5, 10, 29]) {
      const terrible = played(starts, 0.01, { skips10: starts, skips30: starts })
      const assessment = assessTrack(terrible, old, { priors, meanScore, now: NOW })
      expect(assessment.candidateForRetirement).toBe(false)
    }
  })

  it('flags a well-sampled, consistently poor track as RETIRE?', () => {
    const poor = played(600, 0.25, { completions: 30, skips10: 250, skips30: 380 })
    const assessment = assessTrack(poor, old, { priors, meanScore, now: NOW })
    expect(assessment.candidateForRetirement).toBe(true)
    expect(assessment.status).toBe('RETIRE?')
  })

  it('does not flag it when it recovered recently', () => {
    const poor = played(600, 0.25, { completions: 30, skips10: 250, skips30: 380 })
    const recentGood = played(60, 0.9, { completions: 50 })
    const assessment = assessTrack(poor, old, {
      priors,
      meanScore,
      now: NOW,
      recent: { stats: recentGood, meanScore, priors },
    })
    expect(assessment.candidateForRetirement).toBe(false)
    expect(assessment.status).toBe('WATCH')
  })

  it('does not flag a poor but very recent track (needs time on air)', () => {
    const poor = played(600, 0.25, { completions: 30, skips10: 250, skips30: 380 })
    expect(assessTrack(poor, new Date(NOW - 3 * DAY).toISOString(), { priors, meanScore, now: NOW }).candidateForRetirement).toBe(false)
  })

  it('labels great tracks as GREAT and average ones as GOOD', () => {
    const great = played(500, 0.95, { completions: 450, likes: 80 })
    expect(assessTrack(great, old, { priors, meanScore, now: NOW }).status).toBe('GREAT')
    expect(assessTrack(average, old, { priors, meanScore, now: NOW }).status).toBe('GOOD')
  })
})
