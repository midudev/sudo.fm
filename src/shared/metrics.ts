import type { Counters, TrackStats } from './types.ts'

export const COUNTER_KEYS = [
  'impressions',
  'starts',
  'sessions',
  'validPlays',
  'listenSeconds',
  'skips10',
  'skips30',
  'completions',
  'replays',
  'likes',
  'unlikes',
] as const satisfies readonly (keyof Counters)[]

export const emptyCounters = (): Counters => ({
  impressions: 0,
  starts: 0,
  sessions: 0,
  validPlays: 0,
  listenSeconds: 0,
  skips10: 0,
  skips30: 0,
  completions: 0,
  replays: 0,
  likes: 0,
  unlikes: 0,
})

export const addCounters = (a: Counters, b: Counters): Counters => {
  const out = emptyCounters()
  for (const key of COUNTER_KEYS) out[key] = a[key] + b[key]
  return out
}

const ratio = (num: number, den: number): number => (den > 0 ? num / den : 0)

/** Share of the track actually heard, summed over plays: Σ listened / (plays × duration). */
export const listenRatio = (stats: Pick<TrackStats, 'listenSeconds' | 'starts' | 'duration'>): number =>
  Math.min(1, ratio(stats.listenSeconds, stats.starts * stats.duration))

/** Plain (unsmoothed) rates, for display. Ranking uses the smoothed versions in ranking.ts. */
export interface Rates {
  listenRatio: number
  avgListenSeconds: number
  validPlayRate: number
  completionRate: number
  skip10Rate: number
  skip30Rate: number
  likeRate: number
  replayRate: number
}

export const rates = (stats: TrackStats): Rates => ({
  listenRatio: listenRatio(stats),
  avgListenSeconds: ratio(stats.listenSeconds, stats.starts),
  validPlayRate: ratio(stats.validPlays, stats.starts),
  completionRate: ratio(stats.completions, stats.starts),
  skip10Rate: ratio(stats.skips10, stats.starts),
  skip30Rate: ratio(stats.skips30, stats.starts),
  likeRate: ratio(stats.likes, stats.sessions),
  replayRate: ratio(stats.replays, stats.sessions),
})
