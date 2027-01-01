/**
 * Pure presence protocol & scheduling rules shared by the Worker and client.
 * Wire format is intentionally minimal: a plain ASCII integer ("42") for counts
 * and 1-byte "p"/"q" frames for keepalive auto-responses that never wake the DO.
 */

import { LOCALES, type Lang } from './i18n.ts'
import { MESSAGES } from './messages.ts'

export const PRESENCE_PATH = '/api/online'
export const PRESENCE_ROOM_NAME = 'global'

/** Handled at the edge via Durable Object WebSocket auto-response (0 DO wakes). */
export const PRESENCE_PING = 'p'
export const PRESENCE_PONG = 'q'

/** Coalesce bursty joins/leaves so spikes never cause O(N^2) broadcast storms. */
export const PRESENCE_BROADCAST_INTERVAL_MS = 3_000

/** Keep mobile/NAT sockets alive without waking the hibernating Durable Object. */
export const PRESENCE_KEEPALIVE_MS = 45_000

export const PRESENCE_RECONNECT_BASE_MS = 2_000
export const PRESENCE_RECONNECT_MAX_MS = 60_000

const COUNT_PATTERN = /^\d{1,7}$/

export const encodePresenceCount = (count: number): string => {
  if (!Number.isFinite(count) || count <= 0) return '0'
  return String(Math.floor(count))
}

export const parsePresenceMessage = (data: unknown): number | null => {
  if (typeof data !== 'string' || !COUNT_PATTERN.test(data)) return null
  return Number(data)
}

const wholeCount = (count: number): number => Math.max(0, Math.floor(count))

export const formatOnlineCount = (count: number, lang: Lang): string => `${wholeCount(count).toLocaleString(LOCALES[lang])} online`

export const spokenOnlineCount = (count: number, lang: Lang): string => {
  const n = wholeCount(count)
  return MESSAGES[lang].visitorsOnline(n, n.toLocaleString(LOCALES[lang]))
}

export const nextReconnectDelay = (attempt: number, random = Math.random()): number => {
  const clampedAttempt = Math.max(0, Math.floor(attempt))
  const exp = Math.min(PRESENCE_RECONNECT_MAX_MS, PRESENCE_RECONNECT_BASE_MS * 2 ** clampedAttempt)
  const clampedRandom = Math.min(1, Math.max(0, random))
  return Math.round(exp * (0.75 + 0.5 * clampedRandom))
}

export type BroadcastDecision = { action: 'noop' } | { action: 'now' } | { action: 'defer'; at: number }

export interface BroadcastInput {
  count: number
  lastBroadcastCount: number | null
  lastBroadcastAt: number
  now: number
  intervalMs?: number
}

/**
 * During steady traffic broadcasts happen immediately (0 alarms, 0 storage writes).
 * During traffic spikes broadcasts coalesce to at most one per `intervalMs`.
 */
export const decideBroadcast = ({
  count,
  lastBroadcastCount,
  lastBroadcastAt,
  now,
  intervalMs = PRESENCE_BROADCAST_INTERVAL_MS,
}: BroadcastInput): BroadcastDecision => {
  if (count === lastBroadcastCount) return { action: 'noop' }
  if (lastBroadcastAt <= 0 || now - lastBroadcastAt >= intervalMs) return { action: 'now' }
  return { action: 'defer', at: lastBroadcastAt + intervalMs }
}

/** Normalizes ws/wss request URLs to http/https origins for strict same-origin checks. */
export const isSameOriginWebSocket = (originHeader: string | null, requestUrl: string): boolean => {
  if (!originHeader) return false
  try {
    const parsed = new URL(requestUrl)
    const expectedOrigin =
      parsed.protocol === 'wss:'
        ? `https://${parsed.host}`
        : parsed.protocol === 'ws:'
          ? `http://${parsed.host}`
          : parsed.origin
    return originHeader === expectedOrigin
  } catch {
    return false
  }
}
