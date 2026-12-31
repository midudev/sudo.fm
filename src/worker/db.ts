import type { CounterDelta } from '../shared/events.ts'
import { COUNTER_KEYS, emptyCounters } from '../shared/metrics.ts'
import type { Counters } from '../shared/types.ts'

const COLUMNS: Record<keyof Counters, string> = {
  impressions: 'impressions',
  starts: 'starts',
  sessions: 'sessions',
  validPlays: 'valid_plays',
  listenSeconds: 'listen_seconds',
  skips10: 'skips_10',
  skips30: 'skips_30',
  completions: 'completions',
  replays: 'replays',
  likes: 'likes',
  unlikes: 'unlikes',
}

/** UTC hour bucket, e.g. "2026-10-07T21". Sorts lexicographically. */
export const hourKey = (time: number | Date): string => new Date(time).toISOString().slice(0, 13)

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

const rowToCounters = (row: Record<string, unknown>): Counters => {
  const counters = emptyCounters()
  for (const key of COUNTER_KEYS) counters[key] = Number(row[COLUMNS[key]] ?? 0) || 0
  return counters
}

const toMap = (rows: Record<string, unknown>[]): Map<string, Counters> =>
  new Map(rows.map((row) => [String(row.track_id), rowToCounters(row)]))

/** Upserts for the all-time and hourly tables. Column names come from a fixed map. */
export const incrementStatements = (db: D1Database, trackId: string, delta: CounterDelta, now: number): D1PreparedStatement[] => {
  const entries = Object.entries(delta).filter(([, value]) => typeof value === 'number' && value !== 0) as [keyof CounterDelta, number][]
  if (entries.length === 0) return []
  const columns = entries.map(([key]) => COLUMNS[key])
  const values = entries.map(([, value]) => value)
  const placeholders = columns.map(() => '?').join(', ')
  const updates = columns.map((c) => `${c} = ${c} + excluded.${c}`).join(', ')

  return [
    db
      .prepare(`INSERT INTO track_stats (track_id, ${columns.join(', ')}, updated_at) VALUES (?, ${placeholders}, ?)
        ON CONFLICT (track_id) DO UPDATE SET ${updates}, updated_at = excluded.updated_at`)
      .bind(trackId, ...values, new Date(now).toISOString()),
    db
      .prepare(`INSERT INTO track_stats_hourly (track_id, hour, ${columns.join(', ')}) VALUES (?, ?, ${placeholders})
        ON CONFLICT (track_id, hour) DO UPDATE SET ${updates}`)
      .bind(trackId, hourKey(now), ...values),
  ]
}

export const loadAllTime = async (db: D1Database): Promise<Map<string, Counters>> => {
  const { results } = await db.prepare('SELECT * FROM track_stats').all<Record<string, unknown>>()
  return toMap(results)
}

const SUMS = COUNTER_KEYS.map((key) => `SUM(${COLUMNS[key]}) AS ${COLUMNS[key]}`).join(', ')

const windowStatement = (db: D1Database, from: number, to: number) =>
  db
    .prepare(`SELECT track_id, ${SUMS} FROM track_stats_hourly WHERE hour >= ? AND hour < ? GROUP BY track_id`)
    .bind(hourKey(from), hourKey(to))

export interface AdminData {
  allTime: Map<string, Counters>
  last24h: Map<string, Counters>
  last7d: Map<string, Counters>
  prev7d: Map<string, Counters>
  daily: { day: string; starts: number; listenSeconds: number }[]
}

/** All admin queries in one round trip. Windows have hour granularity. */
export const loadAdminData = async (db: D1Database, now: number, days = 14): Promise<AdminData> => {
  const end = now + HOUR_MS
  const [allTime, last24h, last7d, prev7d, daily] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT * FROM track_stats'),
    windowStatement(db, now - DAY_MS, end),
    windowStatement(db, now - 7 * DAY_MS, end),
    windowStatement(db, now - 14 * DAY_MS, now - 7 * DAY_MS),
    db
      .prepare(`SELECT substr(hour, 1, 10) AS day, SUM(starts) AS starts, SUM(listen_seconds) AS listen_seconds
        FROM track_stats_hourly WHERE hour >= ? GROUP BY day`)
      .bind(hourKey(now - days * DAY_MS)),
  ])
  return {
    allTime: toMap(allTime!.results),
    last24h: toMap(last24h!.results),
    last7d: toMap(last7d!.results),
    prev7d: toMap(prev7d!.results),
    daily: daily!.results.map((row) => ({
      day: String(row.day),
      starts: Number(row.starts ?? 0),
      listenSeconds: Number(row.listen_seconds ?? 0),
    })),
  }
}

// ─── Likes ──────────────────────────────────────────────────────────────────

const countLikes = async (db: D1Database, trackId: string): Promise<number> =>
  (await db.prepare('SELECT COUNT(*) AS n FROM track_likes WHERE track_id = ?').bind(trackId).first<number>('n')) ?? 0

const syncLikeCounters = (db: D1Database, trackId: string, action: 'like' | 'unlike', now: number) =>
  db.batch([
    db
      .prepare(`INSERT INTO track_stats (track_id, likes, unlikes, updated_at)
        VALUES (?1, (SELECT COUNT(*) FROM track_likes WHERE track_id = ?1), ?2, ?3)
        ON CONFLICT (track_id) DO UPDATE SET likes = excluded.likes, unlikes = unlikes + excluded.unlikes, updated_at = excluded.updated_at`)
      .bind(trackId, action === 'unlike' ? 1 : 0, new Date(now).toISOString()),
    db
      .prepare(`INSERT INTO track_stats_hourly (track_id, hour, likes, unlikes) VALUES (?, ?, ?, ?)
        ON CONFLICT (track_id, hour) DO UPDATE SET likes = likes + excluded.likes, unlikes = unlikes + excluded.unlikes`)
      .bind(trackId, hourKey(now), action === 'like' ? 1 : 0, action === 'unlike' ? 1 : 0),
  ])

export interface LikeResult {
  /** False when the like already existed (or did not, for unlike): idempotent. */
  changed: boolean
  likes: number
}

export const setLike = async (db: D1Database, listenerHash: string, trackId: string, liked: boolean, now: number): Promise<LikeResult> => {
  const result = liked
    ? await db
        .prepare('INSERT INTO track_likes (listener_hash, track_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
        .bind(listenerHash, trackId, new Date(now).toISOString())
        .run()
    : await db.prepare('DELETE FROM track_likes WHERE listener_hash = ? AND track_id = ?').bind(listenerHash, trackId).run()

  const changed = (result.meta.changes ?? 0) > 0
  if (changed) await syncLikeCounters(db, trackId, liked ? 'like' : 'unlike', now)
  return { changed, likes: await countLikes(db, trackId) }
}

export const loadPublicLikes = async (db: D1Database, listenerHash: string | null) => {
  const statements = [db.prepare('SELECT track_id, likes FROM track_stats WHERE likes > 0')]
  if (listenerHash) statements.push(db.prepare('SELECT track_id FROM track_likes WHERE listener_hash = ?').bind(listenerHash))
  const [counts, liked] = await db.batch<{ track_id: string; likes?: number }>(statements)
  return {
    counts: new Map(counts!.results.map((row) => [row.track_id, Number(row.likes ?? 0)])),
    liked: liked ? liked.results.map((row) => row.track_id) : [],
  }
}
