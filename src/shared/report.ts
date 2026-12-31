/**
 * Builds everything the /admin panel shows from raw counters. Pure, so the
 * Worker only has to run the queries.
 */
import { isPlayable } from './catalog.ts'
import { addCounters, emptyCounters, rates, type Rates } from './metrics.ts'
import {
  DEFAULT_RANKING_CONFIG,
  assessTrack,
  catalogMeanScore,
  estimatePriors,
  scoreTrack,
  type Assessment,
  type RankingConfig,
} from './ranking.ts'
import { analyzeTags, tagInsights, type Insight, type TagRow } from './tags.ts'
import type { Counters, RightsStatus, Track, TrackStats } from './types.ts'

export type Period = 'all' | 'last7d' | 'prev7d'

export interface PeriodMetrics extends Counters, Rates {
  listenHours: number
  score: number
}

export interface AdminTrackRow {
  id: string
  title: string
  genres: string[]
  moods: string[]
  preset: string | null
  createdAt: string
  duration: number
  rightsStatus: RightsStatus
  active: boolean
  playable: boolean
  periods: Record<Period, PeriodMetrics>
  assessment: Assessment
}

export interface SummaryWindow {
  plays: number
  validPlays: number
  sessions: number
  listenHours: number
  likes: number
  skips: number
  completionRate: number
  skipRate: number
}

export interface DailyPoint {
  day: string
  plays: number
  listenHours: number
}

export interface AdminReport {
  generatedAt: string
  summary: { last24h: SummaryWindow; last7d: SummaryWindow; prev7d: SummaryWindow }
  daily: DailyPoint[]
  meanScore: number
  tracks: AdminTrackRow[]
  tags: TagRow[]
  insights: Insight[]
  config: Pick<RankingConfig, 'weights' | 'explorationRate' | 'learningStarts'> & { retirementMinStarts: number }
}

export interface ReportInput {
  catalog: readonly Track[]
  allTime: ReadonlyMap<string, Counters>
  last24h: ReadonlyMap<string, Counters>
  last7d: ReadonlyMap<string, Counters>
  prev7d: ReadonlyMap<string, Counters>
  /** Per-day totals, any order, `day` as YYYY-MM-DD (UTC). */
  daily: readonly { day: string; starts: number; listenSeconds: number }[]
  now: number
  days?: number
  config?: RankingConfig
}

const withDuration = (counters: Counters | undefined, duration: number): TrackStats => ({
  ...(counters ?? emptyCounters()),
  duration,
})

export const summarize = (windowCounters: ReadonlyMap<string, Counters>, trackIds?: ReadonlySet<string>): SummaryWindow => {
  let total = emptyCounters()
  for (const [id, counters] of windowCounters) {
    if (!trackIds || trackIds.has(id)) total = addCounters(total, counters)
  }
  return {
    plays: total.starts,
    validPlays: total.validPlays,
    sessions: total.sessions,
    listenHours: total.listenSeconds / 3600,
    likes: total.likes,
    skips: total.skips30,
    completionRate: total.starts > 0 ? total.completions / total.starts : 0,
    skipRate: total.starts > 0 ? total.skips30 / total.starts : 0,
  }
}

export const dailySeries = (rows: ReportInput['daily'], now: number, days = 14): DailyPoint[] => {
  const byDay = new Map(rows.map((r) => [r.day, r]))
  const out: DailyPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10)
    const row = byDay.get(day)
    out.push({ day, plays: row?.starts ?? 0, listenHours: (row?.listenSeconds ?? 0) / 3600 })
  }
  return out
}

export const buildAdminReport = (input: ReportInput): AdminReport => {
  const config = input.config ?? DEFAULT_RANKING_CONFIG
  const playable = input.catalog.filter(isPlayable)
  const statsFor = (map: ReadonlyMap<string, Counters>, tracks: readonly Track[]) =>
    tracks.map((t) => withDuration(map.get(t.id), t.duration))

  const periodMaps: Record<Period, ReadonlyMap<string, Counters>> = { all: input.allTime, last7d: input.last7d, prev7d: input.prev7d }
  const periodPriors = {
    all: estimatePriors(statsFor(input.allTime, playable), config),
    last7d: estimatePriors(statsFor(input.last7d, playable), config),
    prev7d: estimatePriors(statsFor(input.prev7d, playable), config),
  }
  const meanScore = catalogMeanScore(statsFor(input.allTime, playable), { priors: periodPriors.all, config })
  const recentMean = catalogMeanScore(statsFor(input.last7d, playable), { priors: periodPriors.last7d, config })

  const tracks: AdminTrackRow[] = input.catalog.map((track) => {
    const periods = {} as Record<Period, PeriodMetrics>
    for (const period of ['all', 'last7d', 'prev7d'] as const) {
      const stats = withDuration(periodMaps[period].get(track.id), track.duration)
      periods[period] = {
        ...stats,
        ...rates(stats),
        listenHours: stats.listenSeconds / 3600,
        score: scoreTrack(stats, { priors: periodPriors[period], config }),
      }
    }
    const assessment = assessTrack(withDuration(input.allTime.get(track.id), track.duration), track.createdAt, {
      priors: periodPriors.all,
      meanScore,
      now: input.now,
      config,
      recent: { stats: withDuration(input.last7d.get(track.id), track.duration), meanScore: recentMean, priors: periodPriors.last7d },
    })
    return {
      id: track.id,
      title: track.title,
      genres: track.genres,
      moods: track.moods,
      preset: track.preset ?? null,
      createdAt: track.createdAt,
      duration: track.duration,
      rightsStatus: track.rightsStatus,
      active: track.active,
      playable: isPlayable(track),
      periods,
      assessment,
    }
  })

  // Style analytics over every track that has ever been on air.
  const tagged = input.catalog
    .filter((t) => (input.allTime.get(t.id)?.starts ?? 0) > 0)
    .map((t) => ({ genres: t.genres, moods: t.moods, preset: t.preset, stats: withDuration(input.allTime.get(t.id), t.duration) }))
  const tags = analyzeTags(tagged)

  return {
    generatedAt: new Date(input.now).toISOString(),
    summary: {
      last24h: summarize(input.last24h),
      last7d: summarize(input.last7d),
      prev7d: summarize(input.prev7d),
    },
    daily: dailySeries(input.daily, input.now, input.days),
    meanScore,
    tracks,
    tags,
    insights: tagInsights(tags),
    config: {
      weights: config.weights,
      explorationRate: config.explorationRate,
      learningStarts: config.learningStarts,
      retirementMinStarts: config.retirement.minStarts,
    },
  }
}
