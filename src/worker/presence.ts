import {
  PRESENCE_BROADCAST_INTERVAL_MS,
  PRESENCE_PATH,
  PRESENCE_ROOM_NAME,
  decideBroadcast,
  encodePresenceCount,
  isSameOriginWebSocket,
} from '../shared/presence.ts'

export interface PresenceSocket {
  send(message: string): void
  close(code?: number, reason?: string): void
}

export interface PresenceRoomState {
  getWebSockets(): readonly PresenceSocket[]
  setAlarm(at: number): Promise<void> | void
}

export interface PresenceEnv {
  PRESENCE?: DurableObjectNamespace
  ASSETS?: Fetcher
}

const isValidCloseCode = (code: number): boolean => code === 1000 || (code >= 3000 && code <= 4999)

const safeSend = (socket: PresenceSocket, message: string): void => {
  try {
    socket.send(message)
  } catch {
    // Socket is already closing; Cloudflare will invoke webSocketClose/webSocketError.
  }
}

const safeClose = (socket: PresenceSocket, code?: number, reason?: string): void => {
  try {
    if (typeof code === 'number' && isValidCloseCode(code)) socket.close(code, reason)
    else socket.close()
  } catch {
    // Already closed.
  }
}

/**
 * Pure coordination logic for the PresenceRoom Durable Object.
 * Uses zero persistent storage during steady traffic; only sets a coalescing
 * alarm when joins/leaves arrive faster than PRESENCE_BROADCAST_INTERVAL_MS.
 */
export class PresenceController {
  private lastBroadcastCount: number | null = null
  private lastBroadcastAt = 0
  private alarmPending = false
  private readonly state: PresenceRoomState
  private readonly now: () => number
  private readonly intervalMs: number

  constructor(state: PresenceRoomState, options: { now?: () => number; intervalMs?: number } = {}) {
    this.state = state
    this.now = options.now ?? Date.now
    this.intervalMs = options.intervalMs ?? PRESENCE_BROADCAST_INTERVAL_MS
  }

  async onConnect(socket: PresenceSocket): Promise<void> {
    const sockets = this.state.getWebSockets()
    const count = sockets.length
    // New visitor sees the exact live count immediately, even during a coalesced burst.
    safeSend(socket, encodePresenceCount(count))
    await this.syncCount(sockets, socket)
  }

  async onDisconnect(socket: PresenceSocket, code?: number, reason?: string): Promise<void> {
    safeClose(socket, code, reason)
    const remaining = this.state.getWebSockets().filter((ws) => ws !== socket)
    await this.syncCount(remaining)
  }

  async onAlarm(): Promise<void> {
    this.alarmPending = false
    const sockets = this.state.getWebSockets()
    const count = sockets.length
    const now = this.now()
    if (count === 0) {
      this.lastBroadcastCount = 0
      this.lastBroadcastAt = now
      return
    }
    if (count === this.lastBroadcastCount) return
    this.broadcast(sockets, count)
    this.lastBroadcastCount = count
    this.lastBroadcastAt = now
  }

  private async syncCount(sockets: readonly PresenceSocket[], skip?: PresenceSocket): Promise<void> {
    const count = sockets.length
    const now = this.now()
    if (count === 0) {
      this.lastBroadcastCount = 0
      this.lastBroadcastAt = now
      return
    }
    const decision = decideBroadcast({
      count,
      lastBroadcastCount: this.lastBroadcastCount,
      lastBroadcastAt: this.lastBroadcastAt,
      now,
      intervalMs: this.intervalMs,
    })
    if (decision.action === 'noop') return
    if (decision.action === 'now') {
      this.broadcast(sockets, count, skip)
      this.lastBroadcastCount = count
      this.lastBroadcastAt = now
      return
    }
    if (!this.alarmPending) {
      this.alarmPending = true
      await this.state.setAlarm(decision.at)
    }
  }

  private broadcast(sockets: readonly PresenceSocket[], count: number, skip?: PresenceSocket): void {
    const payload = encodePresenceCount(count)
    for (const ws of sockets) {
      if (ws === skip) continue
      safeSend(ws, payload)
    }
  }
}

/** Validates WebSocket upgrade requests for `/api/online` before touching the Durable Object. */
export const handlePresenceFetch = (request: Request, env: PresenceEnv): Promise<Response> | Response | null => {
  const url = new URL(request.url)
  if (url.pathname !== PRESENCE_PATH) return null
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET' } })
  }
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
    return new Response('Upgrade Required', { status: 426, headers: { upgrade: 'websocket' } })
  }
  if (!isSameOriginWebSocket(request.headers.get('origin'), request.url)) {
    return new Response('Forbidden', { status: 403 })
  }
  if (!env.PRESENCE) {
    return new Response('Presence Unavailable', { status: 503 })
  }
  const id = env.PRESENCE.idFromName(PRESENCE_ROOM_NAME)
  return env.PRESENCE.get(id).fetch(request)
}
