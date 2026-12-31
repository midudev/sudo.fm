import { local, session } from './storage.ts'

const uuid = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const randomId = (): string => uuid()

/**
 * Anonymous, persistent id used ONLY for likes ("have I liked this?").
 * Random, stored in this browser, and hashed with a secret on the server.
 */
export const getListenerId = (): string => {
  const existing = local.get<string>('listener')
  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing
  const id = uuid()
  local.set('listener', id)
  return id
}

const SESSION_TIMEOUT_MS = 30 * 60_000

interface ListeningSession {
  id: string
  lastSeen: number
  /** Tracks started in this session (to tell first listens from replays). */
  started: string[]
}

/**
 * A session lives in sessionStorage (one per tab, survives reloads) and
 * expires after 30 minutes without activity.
 */
export const currentSession = (): ListeningSession => {
  const now = Date.now()
  let value = session.get<ListeningSession>('session')
  if (!value || typeof value.id !== 'string' || now - value.lastSeen > SESSION_TIMEOUT_MS) {
    value = { id: uuid(), lastSeen: now, started: [] }
  }
  value.lastSeen = now
  session.set('session', value)
  return value
}

export const markStartedInSession = (trackId: string): void => {
  const value = currentSession()
  if (!value.started.includes(trackId)) {
    value.started.push(trackId)
    session.set('session', value)
  }
}
