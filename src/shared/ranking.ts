/**
 * Track ranking and next-track selection.
 *
 * 1. scoreTrack() turns a track's counters into a quality score in [0, 1].
 *    Every rate is smoothed with a Bayesian prior (pseudo-counts) so a track
 *    with 1 like out of 1 listener is NOT better than 500 out of 1000: with
 *    little data a track scores close to the catalog average, and it moves
 *    away from it only as evidence accumulates.
 *    Raw play counts are deliberately NOT a quality signal (that would create
 *    a rich-get-richer loop); they only control how much we trust the rates.
 *
 * 2. pickNextTrack() balances exploitation and exploration:
 *    - with probability `1 - explorationRate` (80 %) it exploits: a softmax
 *      over scores, so good tracks are favoured without one track hogging the
 *      air (a lucky early track regresses to the mean as plays accumulate);
 *    - with probability `explorationRate` (20 %) it explores: it prefers tracks
 *      with few samples, so new tracks get a fair chance to prove themselves.
 *    New tracks also get a small bonus that halves every `newTrackHalfLifeDays`.
 *    A track never comes back until `recentShare` of the channel has played.
 *
 * 3. assessTrack() labels tracks for the admin panel and flags
 *    `candidateForRetirement` only with a large sample and consistently poor
 *    metrics. Nothing is ever removed automatically.
 *
 * Every knob lives in DEFAULT_RANKING_CONFIG.
 */
import type { TrackStats } from './types.ts'

export interface Prior {
  /** Expected rate for a track we know nothing about. */
  mean: number
  /** How many observations the prior is worth (higher = more conservative). */
  strength: number
}

export interface Priors {
  listen: Prior
  completion: Prior
  skip: Prior
  like: Prior
  replay: Prior
}

export interface RankingConfig {
  /** Positive signals add, `skip` subtracts. Scores are normalised to [0, 1]. */
  weights: { listen: number; completion: number; like: number; replay: number; skip: number }
  defaultPriors: Priors
  /** Like rate (likes per listening session) considered "excellent" → component 1.0. */
  likeRateCeiling: number
  /** Replay rate (replays per session) considered "excellent" → component 1.0. */
  replayRateCeiling: number
  /** Catalog-wide starts needed to trust the observed averages half-way over defaults. */
  priorBlendStarts: number
  explorationRate: number
  /**
   * Softmax temperature: lower = greedier. With 0.1 a track scoring 0.1 higher
   * is picked e ≈ 2.7× more often, 0.2 higher ≈ 7.4×. Too low and the same
   * handful of tracks would loop; too high and quality stops mattering.
   */
  temperature: number
  newTrackBonus: number
  newTrackHalfLifeDays: number
  /**
   * Share of the channel that must play before a track can come back. The rest
   * is what the ranking chooses from: at 1 every track would play equally often.
   */
  recentShare: number
  /** Below this many starts a track is still LEARNING and part of the exploration pool. */
  learningStarts: number
  newTrackDays: number
  status: { greatMargin: number; watchMargin: number }
  retirement: {
    minStarts: number
    minAgeDays: number
    /** Score must be at least this much below the catalog mean. */
    scoreMargin: number
    /** Skip rate must be at least this much above the catalog average. */
    skipMargin: number
    /** Listen ratio must be at least this much below the catalog average. */
    listenMargin: number
    /** If the recent window has this many starts, it must agree (also below average). */
    minRecentStarts: number
  }
}

/*
 * Why these weights:
 * - listen ratio (0.35) and skips (0.25) come from every single play, so they
 *   are the most robust signals;
 * - likes (0.20) are a strong but sparse signal, hence the heavier prior;
 * - completion (0.15) overlaps with listen ratio, so it gets less weight;
 * - replays (0.05) are rare and noisy.
 */
export const DEFAULT_RANKING_CONFIG: RankingConfig = {
  weights: { listen: 0.35, completion: 0.15, like: 0.2, replay: 0.05, skip: 0.25 },
  defaultPriors: {
    listen: { mean: 0.55, strength: 20 },
    completion: { mean: 0.35, strength: 20 },
    skip: { mean: 0.25, strength: 20 },
    like: { mean: 0.04, strength: 50 },
    replay: { mean: 0.02, strength: 50 },
  },
  likeRateCeiling: 0.2,
  replayRateCeiling: 0.1,
  priorBlendStarts: 500,
  explorationRate: 0.2,
  temperature: 0.1,
  newTrackBonus: 0.1,
  newTrackHalfLifeDays: 7,
  recentShare: 0.75,
  learningStarts: 30,
  newTrackDays: 7,
  status: { greatMargin: 0.05, watchMargin: -0.04 },
  retirement: {
    minStarts: 150,
    minAgeDays: 21,
    scoreMargin: 0.06,
    skipMargin: 0.05,
    listenMargin: 0.05,
    minRecentStarts: 30,
  },
}

const DAY_MS = 86_400_000
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** Bayesian average: (successes + mean·strength) / (trials + strength). */
export const smoothRate = (successes: number, trials: number, prior: Prior): number =>
  (successes + prior.mean * prior.strength) / (trials + prior.strength)

export interface ScoreComponents {
  listen: number
  completion: number
  skip: number
  like: number
  replay: number
}

/** Smoothed rates. A skip before 10 s counts as a full skip, between 10–30 s as half. */
export const scoreComponents = (stats: TrackStats, priors: Priors): ScoreComponents => {
  const fullListens = stats.duration > 0 ? Math.min(stats.listenSeconds / stats.duration, stats.starts) : 0
  return {
    listen: smoothRate(fullListens, stats.starts, priors.listen),
    completion: smoothRate(Math.min(stats.completions, stats.starts), stats.starts, priors.completion),
    skip: smoothRate(Math.min((stats.skips10 + stats.skips30) / 2, stats.starts), stats.starts, priors.skip),
    like: smoothRate(Math.min(stats.likes, stats.sessions), stats.sessions, priors.like),
    replay: smoothRate(Math.min(stats.replays, stats.sessions), stats.sessions, priors.replay),
  }
}

export interface ScoreOptions {
  priors?: Priors
  config?: RankingConfig
}

/** Quality score in [0, 1]. Pure and deterministic. */
export const scoreTrack = (stats: TrackStats, options: ScoreOptions = {}): number => {
  const config = options.config ?? DEFAULT_RANKING_CONFIG
  const c = scoreComponents(stats, options.priors ?? config.defaultPriors)
  const w = config.weights
  const raw =
    w.listen * c.listen +
    w.completion * c.completion +
    w.like * clamp01(c.like / config.likeRateCeiling) +
    w.replay * clamp01(c.replay / config.replayRateCeiling) -
    w.skip * c.skip
  const max = w.listen + w.completion + w.like + w.replay
  return clamp01((raw + w.skip) / (max + w.skip))
}

const emptyStats = (duration = 180): TrackStats => ({
  impressions: 0, starts: 0, sessions: 0, validPlays: 0, listenSeconds: 0, skips10: 0,
  skips30: 0, completions: 0, replays: 0, likes: 0, unlikes: 0, duration,
})

/**
 * Empirical-Bayes priors: the catalog-wide averages, blended with the defaults
 * while there is little data. A track with no data then scores like an
 * average track of *this* radio.
 */
export const estimatePriors = (all: readonly TrackStats[], config: RankingConfig = DEFAULT_RANKING_CONFIG): Priors => {
  let starts = 0, sessions = 0, fullListens = 0, completions = 0, skips = 0, likes = 0, replays = 0
  for (const s of all) {
    starts += s.starts
    sessions += s.sessions
    fullListens += s.duration > 0 ? Math.min(s.listenSeconds / s.duration, s.starts) : 0
    completions += Math.min(s.completions, s.starts)
    skips += Math.min((s.skips10 + s.skips30) / 2, s.starts)
    likes += Math.min(s.likes, s.sessions)
    replays += Math.min(s.replays, s.sessions)
  }
  const d = config.defaultPriors
  const blend = (prior: Prior, successes: number, trials: number): Prior => {
    if (trials <= 0) return prior
    const w = trials / (trials + config.priorBlendStarts)
    return { mean: w * (successes / trials) + (1 - w) * prior.mean, strength: prior.strength }
  }
  return {
    listen: blend(d.listen, fullListens, starts),
    completion: blend(d.completion, completions, starts),
    skip: blend(d.skip, skips, starts),
    like: blend(d.like, likes, sessions),
    replay: blend(d.replay, replays, sessions),
  }
}

const parsedTimestamps = new Map<string, number>()
const parseTimestamp = (iso: string): number => {
  const cached = parsedTimestamps.get(iso)
  if (cached !== undefined) return cached
  const ms = Date.parse(iso)
  if (parsedTimestamps.size < 2048) parsedTimestamps.set(iso, ms)
  return ms
}

export const ageInDays = (createdAt: string, now: number): number =>
  Math.max(0, (now - parseTimestamp(createdAt)) / DAY_MS)

/** Small bonus for new tracks that halves every `newTrackHalfLifeDays`. */
export const newTrackBonus = (createdAt: string, now: number, config: RankingConfig = DEFAULT_RANKING_CONFIG): number => {
  const age = ageInDays(createdAt, now)
  if (!Number.isFinite(age)) return 0
  return config.newTrackBonus * 0.5 ** (age / config.newTrackHalfLifeDays)
}

/** Mean score of tracks with enough data (or the score of an unknown track if none). */
export const catalogMeanScore = (all: readonly TrackStats[], options: ScoreOptions = {}): number => {
  const config = options.config ?? DEFAULT_RANKING_CONFIG
  const known = all.filter((s) => s.starts >= config.learningStarts)
  if (known.length === 0) return scoreTrack(emptyStats(), options)
  return known.reduce((sum, s) => sum + scoreTrack(s, options), 0) / known.length
}

// ─── Selection ──────────────────────────────────────────────────────────────

export interface Candidate {
  id: string
  createdAt: string
  stats: TrackStats
}

export interface PickOptions {
  current?: string | null
  /** Track ids this listener has played, oldest first. */
  recent?: readonly string[]
  /** Tracks that must never be picked (e.g. failed to load). */
  exclude?: readonly string[]
  now?: number
  random?: () => number
  config?: RankingConfig
  priors?: Priors
}

export interface PickResult {
  id: string
  mode: 'exploit' | 'explore'
}

/**
 * Candidates allowed right now: never the current track nor the latest ones
 * played, up to `recentShare` of the pool. With a tiny catalog the recent rule
 * is relaxed first, then the current-track rule, so the radio never goes silent.
 */
export const eligibleCandidates = <T extends { id: string }>(
  candidates: readonly T[],
  { current = null, recent = [], exclude = [], recentShare = DEFAULT_RANKING_CONFIG.recentShare }: {
    current?: string | null
    recent?: readonly string[]
    exclude?: readonly string[]
    recentShare?: number
  },
): T[] => {
  const pool =
    exclude.length === 0
      ? (candidates as T[])
      : (() => {
          const excluded = new Set(exclude)
          return candidates.filter((c) => !excluded.has(c.id))
        })()
  if (recent.length === 0) {
    if (current === null) return pool
    const notCurrent = pool.filter((c) => c.id !== current)
    return notCurrent.length > 0 ? notCurrent : pool
  }
  // Plays from other channels must not use up this channel's window.
  const inPool = new Set<string>()
  for (const c of pool) inPool.add(c.id)
  const limit = Math.floor(pool.length * recentShare)
  const blocked = new Set<string>()
  for (let i = recent.length - 1, seen = 0; i >= 0 && seen < limit; i--) {
    const id = recent[i]!
    if (inPool.has(id)) {
      blocked.add(id)
      seen++
    }
  }
  const fresh = pool.filter((c) => c.id !== current && !blocked.has(c.id))
  if (fresh.length > 0) return fresh
  const notCurrent = pool.filter((c) => c.id !== current)
  return notCurrent.length > 0 ? notCurrent : pool
}

export const weightedPick = <T>(items: readonly T[], weights: readonly number[], random: () => number): T | undefined => {
  const total = weights.reduce((sum, w) => sum + (w > 0 && Number.isFinite(w) ? w : 0), 0)
  if (items.length === 0) return undefined
  if (total <= 0) return items[Math.floor(random() * items.length)]
  let threshold = random() * total
  for (let i = 0; i < items.length; i++) {
    const w = weights[i] ?? 0
    if (!(w > 0 && Number.isFinite(w))) continue
    threshold -= w
    if (threshold < 0) return items[i]
  }
  return items[items.length - 1]
}

export const pickNextTrack = (candidates: readonly Candidate[], options: PickOptions = {}): PickResult | null => {
  const config = options.config ?? DEFAULT_RANKING_CONFIG
  const random = options.random ?? Math.random
  const now = options.now ?? Date.now()
  const priors = options.priors ?? estimatePriors(candidates.map((c) => c.stats), config)

  const eligible = eligibleCandidates(candidates, {
    current: options.current ?? null,
    recent: options.recent ?? [],
    exclude: options.exclude ?? [],
    recentShare: config.recentShare,
  })
  if (eligible.length === 0) return null
  if (eligible.length === 1) return { id: eligible[0]!.id, mode: 'exploit' }

  if (random() < config.explorationRate) {
    const learning = eligible.filter((c) => c.stats.starts < config.learningStarts)
    const pool = learning.length > 0 ? learning : eligible
    const weights = pool.map((c) => 1 / Math.sqrt(1 + c.stats.starts))
    return { id: weightedPick(pool, weights, random)!.id, mode: 'explore' }
  }

  const values = eligible.map((c) => scoreTrack(c.stats, { priors, config }) + newTrackBonus(c.createdAt, now, config))
  const best = Math.max(...values)
  const weights = values.map((v) => Math.exp((v - best) / config.temperature))
  return { id: weightedPick(eligible, weights, random)!.id, mode: 'exploit' }
}

// ─── Assessment (admin) ─────────────────────────────────────────────────────

export type TrackStatus = 'NEW' | 'LEARNING' | 'GOOD' | 'GREAT' | 'WATCH' | 'RETIRE?'

export interface AssessmentContext {
  /** Catalog averages (use estimatePriors over all tracks). */
  priors: Priors
  meanScore: number
  now?: number
  config?: RankingConfig
  /** Same track over a recent window (e.g. last 7 days) to check consistency. */
  recent?: { stats: TrackStats; meanScore: number; priors: Priors }
}

export interface Assessment {
  score: number
  status: TrackStatus
  candidateForRetirement: boolean
  sampleSize: number
  /** 0–1: how much the score is driven by data rather than the prior. */
  confidence: number
  flags: {
    learning: boolean
    belowMean: boolean
    highSkip: boolean
    lowListen: boolean
    recentlyBelowMean: boolean | null
  }
}

export const assessTrack = (stats: TrackStats, createdAt: string, ctx: AssessmentContext): Assessment => {
  const config = ctx.config ?? DEFAULT_RANKING_CONFIG
  const now = ctx.now ?? Date.now()
  const r = config.retirement
  const score = scoreTrack(stats, { priors: ctx.priors, config })
  const components = scoreComponents(stats, ctx.priors)
  const age = ageInDays(createdAt, now)
  const learning = stats.starts < config.learningStarts
  const delta = score - ctx.meanScore

  const belowMean = delta <= -r.scoreMargin
  const highSkip = components.skip >= ctx.priors.skip.mean + r.skipMargin
  const lowListen = components.listen <= ctx.priors.listen.mean - r.listenMargin

  let recentlyBelowMean: boolean | null = null
  if (ctx.recent && ctx.recent.stats.starts >= r.minRecentStarts) {
    recentlyBelowMean = scoreTrack(ctx.recent.stats, { priors: ctx.recent.priors, config }) < ctx.recent.meanScore
  }

  const candidateForRetirement =
    stats.starts >= r.minStarts &&
    age >= r.minAgeDays &&
    belowMean &&
    highSkip &&
    lowListen &&
    recentlyBelowMean !== false

  let status: TrackStatus
  if (learning) status = age < config.newTrackDays ? 'NEW' : 'LEARNING'
  else if (candidateForRetirement) status = 'RETIRE?'
  else if (delta >= config.status.greatMargin) status = 'GREAT'
  else if (delta >= config.status.watchMargin) status = 'GOOD'
  else status = 'WATCH'

  return {
    score,
    status,
    candidateForRetirement,
    sampleSize: stats.starts,
    confidence: stats.starts / (stats.starts + ctx.priors.listen.strength),
    flags: { learning, belowMean, highSkip, lowListen, recentlyBelowMean },
  }
}
