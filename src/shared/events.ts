/**
 * Listening events: semantics, thresholds and server-side validation.
 *
 * A "play" is one stint of a track being the current track, identified by a
 * random `playId`. All durations are *real playback time*: time is only
 * counted while audio is actually playing, and seeking never adds time.
 *
 *   impression  The track became the current track (shown in NOW PLAYING).
 *   start       Playback actually began for this play. `first: true` when it is
 *               the first start of that track in the session (≈ unique listeners).
 *   valid_play  The play reached 10 s of real listening.
 *   complete    The play reached 90 % of the track duration in real listening.
 *               Seeking to the end does not count.
 *   skip_10     The listener changed track (next / previous) after < 10 s.
 *   skip_30     The listener changed track after < 30 s. A skip at 4 s emits
 *               both `skip_10` and `skip_30`. Only plays that started count.
 *   replay      The listener deliberately went back (previous) to a track they
 *               had already started in this session, and it started again.
 *   listen      Heartbeat with `seconds` of real listening since the last one.
 *               Summing them gives total listening time.
 *   like/unlike Recorded by the like endpoint, not by this batch API.
 */

export const THRESHOLDS = {
  validPlaySeconds: 10,
  skip10Seconds: 10,
  skip30Seconds: 30,
  completeRatio: 0.9,
} as const

export const BATCH_EVENT_TYPES = [
  'impression',
  'start',
  'valid_play',
  'complete',
  'skip_10',
  'skip_30',
  'replay',
  'listen',
] as const

export type BatchEventType = (typeof BATCH_EVENT_TYPES)[number]
export type AnalyticsEventType = BatchEventType | 'like' | 'unlike'

export type ClientEvent =
  | { type: 'impression' | 'replay'; trackId: string; playId: string }
  | { type: 'start'; trackId: string; playId: string; first: boolean }
  | { type: 'valid_play' | 'complete' | 'skip_10' | 'skip_30'; trackId: string; playId: string; listened: number }
  | { type: 'listen'; trackId: string; playId: string; seconds: number }

export interface EventBatch {
  sessionId: string
  events: ClientEvent[]
}

export const LIMITS = {
  maxBodyBytes: 32 * 1024,
  maxEventsPerBatch: 50,
  /** A single heartbeat can never carry more than this. */
  maxListenSecondsPerEvent: 120,
  /** Nor can a whole batch (covers retried / queued heartbeats). */
  maxListenSecondsPerBatch: 900,
  /** Tolerance for rounding and decoder differences vs. catalog duration. */
  durationToleranceSeconds: 2,
} as const

export const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/

const ONE_SHOT: ReadonlySet<BatchEventType> = new Set(['impression', 'start', 'valid_play', 'complete', 'skip_10', 'skip_30', 'replay'])

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const round1 = (value: number) => Math.round(value * 10) / 10

export type ParseResult =
  | { ok: true; batch: EventBatch; rejected: number }
  | { ok: false; error: string }

/**
 * Validates an untrusted batch. Structural problems reject the whole batch;
 * individual events that are inconsistent are dropped and counted in `rejected`.
 *
 * @param durations duration (seconds) of every *playable* track, from the catalog.
 */
export const parseEventBatch = (input: unknown, durations: ReadonlyMap<string, number>): ParseResult => {
  if (typeof input !== 'object' || input === null) return { ok: false, error: 'body must be an object' }
  const { sessionId, events } = input as Record<string, unknown>
  if (typeof sessionId !== 'string' || !ID_PATTERN.test(sessionId)) return { ok: false, error: 'invalid sessionId' }
  if (!Array.isArray(events)) return { ok: false, error: 'events must be an array' }
  if (events.length > LIMITS.maxEventsPerBatch) return { ok: false, error: `too many events (max ${LIMITS.maxEventsPerBatch})` }

  const accepted: ClientEvent[] = []
  const seen = new Set<string>()
  let listenBudget: number = LIMITS.maxListenSecondsPerBatch
  let rejected = 0

  for (const raw of events) {
    const event = parseEvent(raw, durations)
    if (!event) {
      rejected++
      continue
    }
    if (ONE_SHOT.has(event.type)) {
      const key = `${event.type}:${event.playId}`
      if (seen.has(key)) {
        rejected++
        continue
      }
      seen.add(key)
    }
    if (event.type === 'listen') {
      if (event.seconds > listenBudget) {
        rejected++
        continue
      }
      listenBudget -= event.seconds
    }
    accepted.push(event)
  }

  return { ok: true, batch: { sessionId, events: accepted }, rejected }
}

const parseEvent = (raw: unknown, durations: ReadonlyMap<string, number>): ClientEvent | null => {
  if (typeof raw !== 'object' || raw === null) return null
  const e = raw as Record<string, unknown>
  const { type, trackId, playId } = e
  if (typeof type !== 'string' || !(BATCH_EVENT_TYPES as readonly string[]).includes(type)) return null
  if (typeof trackId !== 'string' || typeof playId !== 'string' || !ID_PATTERN.test(playId)) return null
  const duration = durations.get(trackId)
  if (duration === undefined) return null
  const maxListened = duration + LIMITS.durationToleranceSeconds

  switch (type as BatchEventType) {
    case 'impression':
    case 'replay':
      return { type: type as 'impression' | 'replay', trackId, playId }
    case 'start':
      return { type: 'start', trackId, playId, first: e.first === true }
    case 'listen': {
      const seconds = e.seconds
      if (!isFiniteNumber(seconds) || seconds <= 0) return null
      if (seconds > Math.min(LIMITS.maxListenSecondsPerEvent, maxListened)) return null
      return { type: 'listen', trackId, playId, seconds: round1(seconds) }
    }
    case 'valid_play':
    case 'complete':
    case 'skip_10':
    case 'skip_30': {
      const listened = e.listened
      if (!isFiniteNumber(listened) || listened < 0 || listened > maxListened) return null
      if (type === 'valid_play' && listened < THRESHOLDS.validPlaySeconds) return null
      if (type === 'complete' && listened < duration * THRESHOLDS.completeRatio - LIMITS.durationToleranceSeconds) return null
      if (type === 'skip_10' && listened >= THRESHOLDS.skip10Seconds) return null
      if (type === 'skip_30' && listened >= THRESHOLDS.skip30Seconds) return null
      return { type: type as 'valid_play' | 'complete' | 'skip_10' | 'skip_30', trackId, playId, listened: round1(listened) }
    }
  }
}

/** Partial counter deltas per track produced by a validated batch. */
export type CounterDelta = Partial<Record<'impressions' | 'starts' | 'sessions' | 'validPlays' | 'listenSeconds' | 'skips10' | 'skips30' | 'completions' | 'replays', number>>

export const aggregateEvents = (events: readonly ClientEvent[]): Map<string, CounterDelta> => {
  const out = new Map<string, CounterDelta>()
  const bump = (trackId: string, key: keyof CounterDelta, by = 1) => {
    const delta = out.get(trackId) ?? {}
    delta[key] = (delta[key] ?? 0) + by
    out.set(trackId, delta)
  }
  for (const event of events) {
    switch (event.type) {
      case 'impression': bump(event.trackId, 'impressions'); break
      case 'start':
        bump(event.trackId, 'starts')
        if (event.first) bump(event.trackId, 'sessions')
        break
      case 'valid_play': bump(event.trackId, 'validPlays'); break
      case 'complete': bump(event.trackId, 'completions'); break
      case 'skip_10': bump(event.trackId, 'skips10'); break
      case 'skip_30': bump(event.trackId, 'skips30'); break
      case 'replay': bump(event.trackId, 'replays'); break
      case 'listen': bump(event.trackId, 'listenSeconds', event.seconds); break
    }
  }
  return out
}
