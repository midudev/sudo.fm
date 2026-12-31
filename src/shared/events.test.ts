import { describe, expect, it } from 'bun:test'
import { LIMITS, aggregateEvents, parseEventBatch } from './events.ts'

const durations = new Map([
  ['night-shift', 180],
  ['rain-loop', 240],
])
const SESSION = 'session-12345678'
const PLAY = 'play-12345678'

const batch = (...events: unknown[]) => ({ sessionId: SESSION, events })
const accepted = (input: unknown) => {
  const result = parseEventBatch(input, durations)
  if (!result.ok) throw new Error(result.error)
  return result
}

describe('parseEventBatch: structure', () => {
  it.each([
    ['null', null],
    ['a string', 'hello'],
    ['missing sessionId', { events: [] }],
    ['a short sessionId', { sessionId: 'abc', events: [] }],
    ['a sessionId with odd characters', { sessionId: '<script>alert(1)</script>', events: [] }],
    ['events not an array', { sessionId: SESSION, events: {} }],
  ])('rejects %s', (_, input) => {
    expect(parseEventBatch(input, durations).ok).toBe(false)
  })

  it('rejects oversized batches', () => {
    const events = Array.from({ length: LIMITS.maxEventsPerBatch + 1 }, () => ({ type: 'impression', trackId: 'night-shift', playId: PLAY }))
    expect(parseEventBatch(batch(...events), durations).ok).toBe(false)
  })

  it('accepts a well-formed batch', () => {
    const result = accepted(
      batch(
        { type: 'impression', trackId: 'night-shift', playId: PLAY },
        { type: 'start', trackId: 'night-shift', playId: PLAY, first: true },
        { type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: 30 },
        { type: 'valid_play', trackId: 'night-shift', playId: PLAY, listened: 10.4 },
      ),
    )
    expect(result.batch.events).toHaveLength(4)
    expect(result.rejected).toBe(0)
  })
})

describe('parseEventBatch: per-event validation', () => {
  const rejects = (event: Record<string, unknown>) => {
    const result = accepted(batch(event))
    expect(result.batch.events).toHaveLength(0)
    expect(result.rejected).toBe(1)
  }

  it('drops unknown event types and tracks', () => {
    rejects({ type: 'purchase', trackId: 'night-shift', playId: PLAY })
    rejects({ type: 'impression', trackId: 'not-in-catalog', playId: PLAY })
    rejects({ type: 'impression', trackId: 'night-shift', playId: 'x' })
    rejects({ type: 'like', trackId: 'night-shift', playId: PLAY })
  })

  it('caps listen seconds per event and against the track duration', () => {
    rejects({ type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: 0 })
    rejects({ type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: -5 })
    rejects({ type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: LIMITS.maxListenSecondsPerEvent + 1 })
    rejects({ type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: Number.NaN })
    rejects({ type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: '30' })
  })

  it('caps total listen seconds per batch', () => {
    const events = Array.from({ length: 10 }, () => ({ type: 'listen', trackId: 'rain-loop', playId: PLAY, seconds: 120 }))
    const result = accepted(batch(...events))
    const total = result.batch.events.reduce((sum, e) => sum + (e.type === 'listen' ? e.seconds : 0), 0)
    expect(total).toBeLessThanOrEqual(LIMITS.maxListenSecondsPerBatch)
    expect(result.rejected).toBeGreaterThan(0)
  })

  it('checks that threshold events are consistent with the seconds listened', () => {
    rejects({ type: 'valid_play', trackId: 'night-shift', playId: PLAY, listened: 4 })
    rejects({ type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 60 })
    rejects({ type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 9999 })
    rejects({ type: 'skip_10', trackId: 'night-shift', playId: PLAY, listened: 15 })
    rejects({ type: 'skip_30', trackId: 'night-shift', playId: PLAY, listened: 31 })
  })

  it('accepts a completion at 90 % of the catalog duration', () => {
    expect(accepted(batch({ type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 162 })).batch.events).toHaveLength(1)
  })

  it('deduplicates one-shot events of the same play', () => {
    const result = accepted(
      batch(
        { type: 'start', trackId: 'night-shift', playId: PLAY, first: true },
        { type: 'start', trackId: 'night-shift', playId: PLAY, first: true },
        { type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 170 },
        { type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 170 },
      ),
    )
    expect(result.batch.events.map((e) => e.type)).toEqual(['start', 'complete'])
    expect(result.rejected).toBe(2)
  })

  it('treats any non-true "first" as false', () => {
    const result = accepted(batch({ type: 'start', trackId: 'night-shift', playId: PLAY, first: 'yes' }))
    expect(result.batch.events[0]).toMatchObject({ first: false })
  })
})

describe('aggregateEvents', () => {
  it('turns events into counter deltas per track', () => {
    const { batch: valid } = accepted(
      batch(
        { type: 'impression', trackId: 'night-shift', playId: PLAY },
        { type: 'start', trackId: 'night-shift', playId: PLAY, first: true },
        { type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: 6 },
        { type: 'skip_10', trackId: 'night-shift', playId: PLAY, listened: 6 },
        { type: 'skip_30', trackId: 'night-shift', playId: PLAY, listened: 6 },
        { type: 'impression', trackId: 'rain-loop', playId: 'play-87654321' },
        { type: 'start', trackId: 'rain-loop', playId: 'play-87654321', first: false },
        { type: 'replay', trackId: 'rain-loop', playId: 'play-87654321' },
      ),
    )
    const deltas = aggregateEvents(valid.events)
    expect(deltas.get('night-shift')).toEqual({ impressions: 1, starts: 1, sessions: 1, listenSeconds: 6, skips10: 1, skips30: 1 })
    expect(deltas.get('rain-loop')).toEqual({ impressions: 1, starts: 1, replays: 1 })
  })
})
