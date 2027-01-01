import { isPlayable } from '../shared/catalog.ts'
import { LIMITS, aggregateEvents, parseEventBatch, ID_PATTERN } from '../shared/events.ts'
import { emptyCounters } from '../shared/metrics.ts'
import { pickNextTrack } from '../shared/ranking.ts'
import { buildAdminReport } from '../shared/report.ts'
import type { Counters, Track } from '../shared/types.ts'
import { filterTracksByVibe, parseVibeId } from '../shared/vibes.ts'
import { authorizeAdmin } from './access.ts'
import { writeAnalytics } from './analytics.ts'
import { incrementStatements, loadAdminData, loadAllTime, loadPublicLikes, setLike } from './db.ts'
import type { AppEnv } from './env.ts'
import { error, isSameOrigin, json, readJsonBody } from './http.ts'
import { LISTENER_ID_PATTERN, hashListener } from './listener.ts'

/** Ranking stats are cached per isolate: /api/next never waits on D1 more than once a minute. */
const STATS_TTL_MS = 60_000
const MAX_QUERY_IDS = 10

export interface App {
  fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response>
}

export const createApp = (catalog: readonly Track[]): App => {
  const playable = catalog.filter(isPlayable)
  const durations = new Map(playable.map((track) => [track.id, track.duration]))
  let statsCache: { at: number; stats: Map<string, Counters> } | null = null

  const rankingStats = async (db: D1Database): Promise<Map<string, Counters>> => {
    if (statsCache && Date.now() - statsCache.at < STATS_TTL_MS) return statsCache.stats
    try {
      statsCache = { at: Date.now(), stats: await loadAllTime(db) }
    } catch (err) {
      // Without stats the radio still works: every track scores as "unknown".
      console.error('could not load ranking stats', err)
      return statsCache?.stats ?? new Map()
    }
    return statsCache.stats
  }

  const idList = (value: string | null): string[] =>
    (value ?? '').split(',').filter((id) => durations.has(id)).slice(-MAX_QUERY_IDS)

  // POST /api/events — batched listening events (fetch keepalive or sendBeacon).
  const postEvents = async (request: Request, env: AppEnv): Promise<Response> => {
    const body = await readJsonBody(request, LIMITS.maxBodyBytes)
    if (!body.ok) return body.response
    const parsed = parseEventBatch(body.value, durations)
    if (!parsed.ok) return error(400, 'invalid_batch', { detail: parsed.error })

    const { sessionId, events } = parsed.batch
    for (const event of events) {
      writeAnalytics(env.ANALYTICS, {
        event: event.type,
        trackId: event.trackId,
        sessionId,
        playId: event.playId,
        detail: event.type === 'start' ? (event.first ? 'first' : 'repeat') : '',
        seconds: event.type === 'listen' ? event.seconds : 'listened' in event ? event.listened : 0,
        duration: durations.get(event.trackId) ?? 0,
      })
    }

    const now = Date.now()
    const statements = [...aggregateEvents(events)].flatMap(([trackId, delta]) => incrementStatements(env.DB, trackId, delta, now))
    if (statements.length > 0) await env.DB.batch(statements)
    return json({ accepted: events.length, rejected: parsed.rejected }, 202)
  }

  // GET /api/next?current=&recent=a,b&exclude=c&vibe= — the radio's next pick.
  const getNext = async (url: URL, env: AppEnv): Promise<Response> => {
    const stats = await rankingStats(env.DB)
    const vibe = parseVibeId(url.searchParams.get('vibe'))
    const pool = filterTracksByVibe(playable, vibe)
    const candidates = pool.map((track) => ({
      id: track.id,
      createdAt: track.createdAt,
      stats: { ...(stats.get(track.id) ?? emptyCounters()), duration: track.duration },
    }))
    const pick = pickNextTrack(candidates, {
      current: url.searchParams.get('current'),
      recent: idList(url.searchParams.get('recent')),
      exclude: idList(url.searchParams.get('exclude')),
    })
    return pick ? json(pick) : error(404, 'no_tracks')
  }

  const listenerHash = async (env: AppEnv, listenerId: unknown): Promise<string | null> => {
    if (!env.LISTENER_SECRET || typeof listenerId !== 'string' || !LISTENER_ID_PATTERN.test(listenerId)) return null
    return hashListener(env.LISTENER_SECRET, listenerId)
  }

  // GET /api/tracks/stats — public like counts + which tracks this listener liked.
  const getTrackStats = async (request: Request, env: AppEnv): Promise<Response> => {
    const hash = await listenerHash(env, request.headers.get('x-listener-id'))
    const { counts, liked } = await loadPublicLikes(env.DB, hash)
    const likes: Record<string, number> = {}
    for (const [id, count] of counts) if (durations.has(id)) likes[id] = count
    return json({ likes, liked: liked.filter((id) => durations.has(id)) })
  }

  // POST | DELETE /api/like/:trackId — idempotent like / unlike.
  const toggleLike = async (request: Request, env: AppEnv, trackId: string): Promise<Response> => {
    if (!durations.has(trackId)) return error(404, 'unknown_track')
    if (!env.LISTENER_SECRET) return error(503, 'likes_not_configured')
    const body = await readJsonBody(request, 1024)
    if (!body.ok) return body.response
    const { listenerId, sessionId } = (body.value ?? {}) as Record<string, unknown>
    const hash = await listenerHash(env, listenerId)
    if (!hash) return error(400, 'invalid_listener')

    const liked = request.method === 'POST'
    const result = await setLike(env.DB, hash, trackId, liked, Date.now())
    if (result.changed) {
      writeAnalytics(env.ANALYTICS, {
        event: liked ? 'like' : 'unlike',
        trackId,
        sessionId: typeof sessionId === 'string' && ID_PATTERN.test(sessionId) ? sessionId : '',
        duration: durations.get(trackId) ?? 0,
      })
    }
    return json({ trackId, liked, likes: result.likes })
  }

  // GET /api/admin/stats — everything /admin needs.
  const getAdminStats = async (request: Request, env: AppEnv, url: URL): Promise<Response> => {
    const auth = await authorizeAdmin(request, env, url)
    if (!auth.ok) return error(auth.status, auth.error, { tokenAuth: Boolean(env.ADMIN_TOKEN) })
    const now = Date.now()
    const data = await loadAdminData(env.DB, now)
    return json(buildAdminReport({ catalog, ...data, now }), 200, { 'x-robots-tag': 'noindex' })
  }

  return {
    async fetch(request, env) {
      const url = new URL(request.url)
      const { pathname } = url
      const method = request.method

      try {
        if (pathname === '/api/events') {
          if (method !== 'POST') return error(405, 'method_not_allowed')
          if (!isSameOrigin(request, url)) return error(403, 'cross_origin')
          return await postEvents(request, env)
        }
        if (pathname === '/api/next') {
          if (method !== 'GET') return error(405, 'method_not_allowed')
          return await getNext(url, env)
        }
        if (pathname === '/api/tracks/stats') {
          if (method !== 'GET') return error(405, 'method_not_allowed')
          return await getTrackStats(request, env)
        }
        const like = /^\/api\/like\/([a-z0-9-]{1,64})$/.exec(pathname)
        if (like) {
          if (method !== 'POST' && method !== 'DELETE') return error(405, 'method_not_allowed')
          if (!isSameOrigin(request, url)) return error(403, 'cross_origin')
          return await toggleLike(request, env, like[1]!)
        }
        if (pathname === '/api/admin/stats') {
          if (method !== 'GET') return error(405, 'method_not_allowed')
          return await getAdminStats(request, env, url)
        }
        if (pathname.startsWith('/api/')) return error(404, 'not_found')
        return env.ASSETS ? env.ASSETS.fetch(request) : error(404, 'not_found')
      } catch (err) {
        console.error(err)
        return error(500, 'internal_error')
      }
    },
  }
}
