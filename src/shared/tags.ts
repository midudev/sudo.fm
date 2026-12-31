/**
 * Style analytics: which tags (genres, moods, Suno presets and tag pairs)
 * perform better than the rest of the catalog. Plain aggregates plus a
 * two-proportion z-test so that noise is not reported as an insight.
 */
import { addCounters, emptyCounters } from './metrics.ts'
import type { Counters, TrackStats } from './types.ts'

export interface TaggedTrack {
  genres: readonly string[]
  moods: readonly string[]
  preset?: string | undefined
  stats: TrackStats
}

export interface GroupMetrics {
  tracks: number
  starts: number
  listenHours: number
  listenRatio: number
  skipRate: number
  completionRate: number
  likeRate: number
}

export type TagKind = 'genre' | 'mood' | 'preset' | 'combo'

export interface TagRow extends GroupMetrics {
  tag: string
  kind: TagKind
  rest: GroupMetrics
  /** Same value for tags that split the catalog identically (or as complements). */
  partition: string
}

export type InsightMetric = 'skipRate' | 'listenRatio' | 'completionRate' | 'likeRate'

export interface Insight {
  tag: string
  kind: TagKind
  metric: InsightMetric
  value: number
  restValue: number
  /** (value - rest) / rest */
  relative: number
  /** Positive when the tag is better than the rest. */
  better: boolean
  z: number
  starts: number
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : 0)

export const groupMetrics = (tracks: readonly TaggedTrack[]): GroupMetrics => {
  let counters: Counters = emptyCounters()
  let expectedSeconds = 0
  for (const t of tracks) {
    counters = addCounters(counters, t.stats)
    expectedSeconds += t.stats.starts * t.stats.duration
  }
  return {
    tracks: tracks.length,
    starts: counters.starts,
    listenHours: counters.listenSeconds / 3600,
    listenRatio: Math.min(1, ratio(counters.listenSeconds, expectedSeconds)),
    skipRate: ratio(counters.skips30, counters.starts),
    completionRate: ratio(counters.completions, counters.starts),
    likeRate: ratio(counters.likes, counters.sessions),
  }
}

const tagsOf = (track: TaggedTrack): { tag: string; kind: TagKind }[] => [
  ...track.genres.map((tag) => ({ tag, kind: 'genre' as const })),
  ...track.moods.map((tag) => ({ tag, kind: 'mood' as const })),
  ...(track.preset ? [{ tag: `preset:${track.preset}`, kind: 'preset' as const }] : []),
]

export const analyzeTags = (tracks: readonly TaggedTrack[], { minPairTracks = 2 } = {}): TagRow[] => {
  const groups = new Map<string, { kind: TagKind; members: Set<TaggedTrack> }>()
  const add = (tag: string, kind: TagKind, track: TaggedTrack) => {
    const group = groups.get(tag) ?? { kind, members: new Set<TaggedTrack>() }
    group.members.add(track)
    groups.set(tag, group)
  }

  for (const track of tracks) {
    const tags = tagsOf(track)
    for (const { tag, kind } of tags) add(tag, kind, track)
    const plain = [...new Set([...track.genres, ...track.moods])].sort()
    for (let i = 0; i < plain.length; i++) {
      for (let j = i + 1; j < plain.length; j++) add(`${plain[i]} + ${plain[j]}`, 'combo', track)
    }
  }

  const indexOf = new Map(tracks.map((t, i) => [t, i]))
  const keyOf = (list: readonly TaggedTrack[]) => list.map((t) => indexOf.get(t)).sort((a, b) => a! - b!).join(',')

  const rows: TagRow[] = []
  for (const [tag, { kind, members }] of groups) {
    if (kind === 'combo' && members.size < minPairTracks) continue
    const inside = [...members]
    const rest = tracks.filter((t) => !members.has(t))
    const partition = [keyOf(inside), keyOf(rest)].sort().join('|')
    rows.push({ tag, kind, ...groupMetrics(inside), rest: groupMetrics(rest), partition })
  }
  return rows.sort((a, b) => b.starts - a.starts || a.tag.localeCompare(b.tag))
}

/** z statistic of the difference between two proportions. */
export const twoProportionZ = (p1: number, n1: number, p2: number, n2: number): number => {
  if (n1 <= 0 || n2 <= 0) return 0
  const pooled = (p1 * n1 + p2 * n2) / (n1 + n2)
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
  return se > 0 ? (p1 - p2) / se : 0
}

const METRICS: { metric: InsightMetric; higherIsBetter: boolean }[] = [
  { metric: 'skipRate', higherIsBetter: false },
  { metric: 'listenRatio', higherIsBetter: true },
  { metric: 'completionRate', higherIsBetter: true },
  { metric: 'likeRate', higherIsBetter: true },
]

/**
 * The most significant differences between a tag and the rest of the catalog,
 * e.g. "rhodes + jazz: 18 % fewer skips". Requires `minStarts` on both sides
 * and |z| ≥ `minZ` (≈ 95 % confidence for 1.96).
 */
export const tagInsights = (rows: readonly TagRow[], { minStarts = 50, minZ = 1.96, minRelative = 0.05, limit = 6 } = {}): Insight[] => {
  const insights: Insight[] = []
  const seen = new Set<string>()
  // Prefer plain tags over presets and pairs when they describe the same split.
  const order: Record<TagKind, number> = { genre: 0, mood: 1, preset: 2, combo: 3 }
  for (const row of [...rows].sort((a, b) => order[a.kind] - order[b.kind])) {
    if (row.starts < minStarts || row.rest.starts < minStarts) continue
    for (const { metric, higherIsBetter } of METRICS) {
      const key = `${row.partition}:${metric}`
      if (seen.has(key)) continue
      const value = row[metric]
      const restValue = row.rest[metric]
      if (restValue <= 0) continue
      const relative = (value - restValue) / restValue
      if (Math.abs(relative) < minRelative) continue
      const z = twoProportionZ(value, row.starts, restValue, row.rest.starts)
      if (Math.abs(z) < minZ) continue
      seen.add(key)
      insights.push({ tag: row.tag, kind: row.kind, metric, value, restValue, relative, better: higherIsBetter ? relative > 0 : relative < 0, z, starts: row.starts })
    }
  }
  return insights.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, limit)
}
