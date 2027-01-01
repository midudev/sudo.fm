import {
  PRESENCE_KEEPALIVE_MS,
  PRESENCE_PATH,
  PRESENCE_PING,
  PRESENCE_PONG,
  nextReconnectDelay,
  parsePresenceMessage,
} from '../shared/presence.ts'
import { createStore, type Store } from './lib/store.ts'

export interface PresenceState {
  /** Number of currently connected visitors, or null until connected. */
  count: number | null
}

export interface Presence {
  state: Store<PresenceState>
  dispose(): void
}

const STALE_AFTER_FAILURES = 3
const IDLE_TIMEOUT_MS = 1_500
const IDLE_FALLBACK_MS = 200

const scheduleIdle = (fn: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(fn, IDLE_FALLBACK_MS)
  return () => window.clearTimeout(id)
}

const presenceSocketUrl = (): string =>
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}${PRESENCE_PATH}`

/**
 * Lightweight WebSocket presence client. Connects after the browser is idle so
 * it never competes with first paint, uses 1-byte keepalives answered at the
 * Cloudflare edge without waking the Durable Object, and backs off with jitter.
 */
export const createPresence = (): Presence => {
  const state = createStore<PresenceState>({ count: null })
  let disposed = false
  let socket: WebSocket | null = null
  let keepaliveId: number | null = null
  let reconnectId: number | null = null
  let cancelIdle: (() => void) | null = null
  let attempt = 0
  let awaitingPong = false

  const clearKeepalive = () => {
    if (keepaliveId !== null) {
      window.clearInterval(keepaliveId)
      keepaliveId = null
    }
  }

  const clearReconnect = () => {
    if (reconnectId !== null) {
      window.clearTimeout(reconnectId)
      reconnectId = null
    }
  }

  const closeSocket = (code?: number, reason?: string) => {
    clearKeepalive()
    const current = socket
    socket = null
    if (!current) return
    try {
      if (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING) {
        if (code !== undefined) current.close(code, reason)
        else current.close()
      }
    } catch {
      // Ignore already-closed sockets.
    }
  }

  const scheduleReconnect = () => {
    if (disposed || reconnectId !== null || navigator.onLine === false) return
    const delay = nextReconnectDelay(attempt)
    attempt += 1
    reconnectId = window.setTimeout(() => {
      reconnectId = null
      connect()
    }, delay)
  }

  const connect = () => {
    if (disposed || socket || typeof WebSocket === 'undefined' || navigator.onLine === false) return
    let ws: WebSocket
    try {
      ws = new WebSocket(presenceSocketUrl())
    } catch {
      scheduleReconnect()
      return
    }
    socket = ws

    ws.addEventListener('open', () => {
      if (disposed || socket !== ws) return
      attempt = 0
      awaitingPong = false
      clearKeepalive()
      keepaliveId = window.setInterval(() => {
        if (disposed || socket !== ws || ws.readyState !== WebSocket.OPEN) return
        if (awaitingPong) {
          // Half-open connection missed the previous edge pong: recycle cleanly.
          ws.close()
          return
        }
        awaitingPong = true
        ws.send(PRESENCE_PING)
      }, PRESENCE_KEEPALIVE_MS)
    })

    ws.addEventListener('message', (event) => {
      if (disposed || socket !== ws) return
      awaitingPong = false
      if (event.data === PRESENCE_PONG) return
      const count = parsePresenceMessage(event.data)
      if (count !== null) state.set({ count })
    })

    ws.addEventListener('close', () => {
      if (socket !== ws) return
      clearKeepalive()
      socket = null
      if (disposed) return
      if (attempt >= STALE_AFTER_FAILURES) state.set({ count: null })
      scheduleReconnect()
    })
  }

  const onOnline = () => {
    if (disposed) return
    clearReconnect()
    attempt = 0
    connect()
  }

  const onOffline = () => {
    clearReconnect()
    closeSocket()
    state.set({ count: null })
  }

  const onPageHide = () => {
    cancelIdle?.()
    cancelIdle = null
    clearReconnect()
    closeSocket(1000, 'bye')
  }

  const onPageShow = (event: PageTransitionEvent) => {
    if (!event.persisted || disposed) return
    clearReconnect()
    attempt = 0
    connect()
  }

  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  window.addEventListener('pagehide', onPageHide)
  window.addEventListener('pageshow', onPageShow)

  cancelIdle = scheduleIdle(() => {
    cancelIdle = null
    connect()
  })

  return {
    state,
    dispose() {
      if (disposed) return
      disposed = true
      cancelIdle?.()
      cancelIdle = null
      clearReconnect()
      closeSocket(1000, 'dispose')
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    },
  }
}
