import { beforeEach, describe, expect, it, vi } from 'bun:test'
import { createTestDb } from '../../test/d1.ts'
import type { Track } from '../shared/types.ts'
import { createApp } from './app.ts'
import type { AppEnv } from './env.ts'
import { hashListener } from './listener.ts'

const ORIGIN = 'https://sudo.fm'
const LISTENER = '6f1c1d0e-8a4b-4c7e-9d2f-1a2b3c4d5e6f'
const SESSION = 'session-12345678'

const track = (id: string, overrides: Partial<Track> = {}): Track => ({
  id,
  title: id,
  file: `${id}.mp3`,
  duration: 180,
  createdAt: '2026-09-01T00:00:00.000Z',
  genres: ['lofi'],
  moods: ['late-night'],
  source: 'suno',
  rightsStatus: 'approved',
  active: true,
  ...overrides,
})

const catalog = [track('night-shift'), track('rain-loop'), track('pending-one', { rightsStatus: 'pending' })]
const ctx = { waitUntil() {}, passThroughOnException() {}, props: {} } as unknown as ExecutionContext

let env: AppEnv
let sqlite: ReturnType<typeof createTestDb>['sqlite']
let analytics: { writeDataPoint: ReturnType<typeof vi.fn> }
const app = createApp(catalog)

const call = (path: string, init: RequestInit & { json?: unknown } = {}) => {
  const { json, ...rest } = init
  const headers = new Headers(rest.headers)
  if (json !== undefined) headers.set('content-type', 'application/json')
  if (rest.method && rest.method !== 'GET' && !headers.has('origin')) headers.set('origin', ORIGIN)
  return app.fetch(new Request(`${ORIGIN}${path}`, { ...rest, headers, ...(json !== undefined ? { body: JSON.stringify(json) } : {}) }), env, ctx)
}

beforeEach(() => {
  const db = createTestDb()
  sqlite = db.sqlite
  analytics = { writeDataPoint: vi.fn() }
  env = { DB: db.d1, ANALYTICS: analytics as unknown as AnalyticsEngineDataset, LISTENER_SECRET: 'test-secret' }
})

describe('likes', () => {
  const like = (trackId: string, method: 'POST' | 'DELETE' = 'POST') =>
    call(`/api/like/${trackId}`, { method, json: { listenerId: LISTENER, sessionId: SESSION } })

  it('likes once even if the request is repeated', async () => {
    const first = await (await like('night-shift')).json()
    const second = await (await like('night-shift')).json()
    expect(first).toEqual({ trackId: 'night-shift', liked: true, likes: 1 })
    expect(second).toEqual({ trackId: 'night-shift', liked: true, likes: 1 })
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM track_likes').get()).toEqual({ n: 1 })
    expect(sqlite.prepare('SELECT likes FROM track_stats WHERE track_id = ?').get('night-shift')).toEqual({ likes: 1 })
    // Only the real change is recorded in Analytics Engine.
    expect(analytics.writeDataPoint).toHaveBeenCalledTimes(1)
  })

  it('never stores the raw listener id', async () => {
    await like('night-shift')
    const row = sqlite.prepare('SELECT listener_hash FROM track_likes').get() as { listener_hash: string }
    expect(row.listener_hash).not.toContain(LISTENER)
    expect(row.listener_hash).toBe(await hashListener('test-secret', LISTENER))
  })

  it('unlikes, idempotently, and counts unlike actions', async () => {
    await like('night-shift')
    expect(await (await like('night-shift', 'DELETE')).json()).toEqual({ trackId: 'night-shift', liked: false, likes: 0 })
    expect(await (await like('night-shift', 'DELETE')).json()).toEqual({ trackId: 'night-shift', liked: false, likes: 0 })
    expect(sqlite.prepare('SELECT likes, unlikes FROM track_stats WHERE track_id = ?').get('night-shift')).toEqual({ likes: 0, unlikes: 1 })
  })

  it('counts likes from different listeners', async () => {
    await like('night-shift')
    await call('/api/like/night-shift', { method: 'POST', json: { listenerId: '00000000-0000-4000-8000-000000000000' } })
    const stats = await (await call('/api/tracks/stats', { headers: { 'x-listener-id': LISTENER } })).json()
    expect(stats).toEqual({ likes: { 'night-shift': 2 }, liked: ['night-shift'] })
  })

  it('rejects unknown or unapproved tracks, bad ids and cross-site requests', async () => {
    expect((await like('pending-one')).status).toBe(404)
    expect((await like('nope')).status).toBe(404)
    expect((await call('/api/like/night-shift', { method: 'POST', json: { listenerId: 'not-a-uuid' } })).status).toBe(400)
    expect((await call('/api/like/night-shift', { method: 'POST', json: { listenerId: LISTENER }, headers: { origin: 'https://evil.example' } })).status).toBe(403)
  })

  it('fails closed without LISTENER_SECRET', async () => {
    delete env.LISTENER_SECRET
    expect((await like('night-shift')).status).toBe(503)
  })
})

describe('POST /api/events', () => {
  const post = (events: unknown[], sessionId = SESSION) => call('/api/events', { method: 'POST', json: { sessionId, events } })
  const PLAY = 'play-abcdefgh'

  it('stores aggregates in D1 and every event in Analytics Engine', async () => {
    const response = await post([
      { type: 'impression', trackId: 'night-shift', playId: PLAY },
      { type: 'start', trackId: 'night-shift', playId: PLAY, first: true },
      { type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: 25 },
      { type: 'valid_play', trackId: 'night-shift', playId: PLAY, listened: 10 },
      { type: 'skip_30', trackId: 'night-shift', playId: PLAY, listened: 25 },
    ])
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ accepted: 5, rejected: 0 })

    const row = sqlite.prepare('SELECT * FROM track_stats WHERE track_id = ?').get('night-shift') as Record<string, number>
    expect(row).toMatchObject({ impressions: 1, starts: 1, sessions: 1, valid_plays: 1, listen_seconds: 25, skips_10: 0, skips_30: 1 })
    const hourly = sqlite.prepare('SELECT SUM(starts) AS starts FROM track_stats_hourly').get()
    expect(hourly).toEqual({ starts: 1 })

    expect(analytics.writeDataPoint).toHaveBeenCalledTimes(5)
    expect(analytics.writeDataPoint).toHaveBeenCalledWith({
      indexes: ['night-shift'],
      blobs: ['listen', 'night-shift', SESSION, PLAY, ''],
      doubles: [25, 180, 0],
    })
  })

  it('accumulates across batches', async () => {
    await post([{ type: 'listen', trackId: 'rain-loop', playId: PLAY, seconds: 30 }])
    await post([{ type: 'listen', trackId: 'rain-loop', playId: PLAY, seconds: 30 }])
    expect(sqlite.prepare('SELECT listen_seconds FROM track_stats WHERE track_id = ?').get('rain-loop')).toEqual({ listen_seconds: 60 })
  })

  it('drops events for pending tracks and absurd values', async () => {
    const response = await post([
      { type: 'impression', trackId: 'pending-one', playId: PLAY },
      { type: 'listen', trackId: 'night-shift', playId: PLAY, seconds: 100_000 },
      { type: 'complete', trackId: 'night-shift', playId: PLAY, listened: 30 },
    ])
    expect(await response.json()).toEqual({ accepted: 0, rejected: 3 })
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM track_stats').get()).toEqual({ n: 0 })
  })

  it('rejects malformed and oversized payloads', async () => {
    expect((await post([], 'bad')).status).toBe(400)
    expect((await call('/api/events', { method: 'POST', body: '{nope', headers: { 'content-type': 'application/json' } })).status).toBe(400)
    const huge = Array.from({ length: 2000 }, () => ({ type: 'impression', trackId: 'night-shift', playId: PLAY }))
    expect((await post(huge)).status).toBe(413)
    expect((await call('/api/events', { method: 'GET' })).status).toBe(405)
  })
})

describe('GET /api/next', () => {
  it('returns a playable track that is not current nor recent', async () => {
    for (let i = 0; i < 20; i++) {
      const pick = (await (await call('/api/next?current=night-shift&recent=night-shift')).json()) as { id: string }
      expect(pick.id).toBe('rain-loop')
    }
  })

  it('never returns pending tracks', async () => {
    const ids = new Set<string>()
    for (let i = 0; i < 50; i++) ids.add(((await (await call('/api/next')).json()) as { id: string }).id)
    expect(ids.has('pending-one')).toBe(false)
  })

  it('filters by vibe when requested', async () => {
    const vibeApp = createApp([
      track('rain-piano', { genres: ['lofi', 'piano'], moods: ['rainy'] }),
      track('night-rhodes', { genres: ['lofi', 'rhodes'], moods: ['late-night'] }),
    ])
    for (let i = 0; i < 10; i++) {
      const res = await vibeApp.fetch(new Request(`${ORIGIN}/api/next?vibe=rain`), env, ctx)
      const pick = (await res.json()) as { id: string }
      expect(pick.id).toBe('rain-piano')
    }
  })
})

describe('GET /api/admin/stats', () => {
  it('is closed when nothing is configured', async () => {
    expect((await call('/api/admin/stats')).status).toBe(503)
  })

  it('requires the bearer token when ADMIN_TOKEN is set', async () => {
    env.ADMIN_TOKEN = 'secret-token'
    expect((await call('/api/admin/stats')).status).toBe(401)
    expect((await call('/api/admin/stats', { headers: { authorization: 'Bearer wrong' } })).status).toBe(401)
    expect((await call('/api/admin/stats', { headers: { authorization: 'Bearer secret-token' } })).status).toBe(200)
  })

  it('ignores the dev bypass outside localhost', async () => {
    env.ADMIN_DEV_BYPASS = '1'
    expect((await call('/api/admin/stats')).status).toBe(503)
    const local = await app.fetch(new Request('http://localhost:5173/api/admin/stats'), env, ctx)
    expect(local.status).toBe(200)
  })

  it('rejects an invalid Access JWT', async () => {
    env.ACCESS_TEAM_DOMAIN = 'team.cloudflareaccess.com'
    env.ACCESS_AUD = 'aud'
    expect((await call('/api/admin/stats', { headers: { 'cf-access-jwt-assertion': 'a.b.c' } })).status).toBe(403)
  })

  it('builds the report including pending tracks', async () => {
    env.ADMIN_TOKEN = 'secret-token'
    await call('/api/events', { method: 'POST', json: { sessionId: SESSION, events: [{ type: 'start', trackId: 'night-shift', playId: 'play-abcdefgh', first: true }] } })
    const report = (await (await call('/api/admin/stats', { headers: { authorization: 'Bearer secret-token' } })).json()) as {
      tracks: { id: string; playable: boolean; periods: { all: { starts: number } } }[]
      summary: { last24h: { plays: number } }
      daily: unknown[]
    }
    expect(report.tracks.map((t) => [t.id, t.playable])).toEqual([
      ['night-shift', true],
      ['rain-loop', true],
      ['pending-one', false],
    ])
    expect(report.tracks[0]!.periods.all.starts).toBe(1)
    expect(report.summary.last24h.plays).toBe(1)
    expect(report.daily).toHaveLength(14)
  })
})
