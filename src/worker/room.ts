/**
 * Pure coordination logic for ephemeral Focus Rooms.
 * Reuses the hibernatable PresenceRoom Durable Object namespace keyed by
 * `room:<roomId>` — zero new DO migrations, zero database writes.
 */
import { isSameOriginWebSocket } from '../shared/presence.ts'
import {
  ROOM_PATH_PREFIX,
  defaultRoomTimer,
  encodeRoomMessage,
  isValidRoomId,
  parseRoomClientMessage,
  type RoomSnapshot,
  type RoomTimerState,
} from '../shared/room.ts'
import type { VibeId } from '../shared/vibes.ts'
import type { PresenceEnv, PresenceSocket } from './presence.ts'

export interface FocusRoomState {
  getWebSockets(): readonly PresenceSocket[]
}

const safeSend = (socket: PresenceSocket, payload: string): void => {
  try {
    socket.send(payload)
  } catch {
    // Socket closing; runtime cleans up.
  }
}

const safeClose = (socket: PresenceSocket, code?: number, reason?: string): void => {
  try {
    if (typeof code === 'number' && (code === 1000 || (code >= 3000 && code <= 4999))) socket.close(code, reason)
    else socket.close()
  } catch {
    // Already closed.
  }
}

export class FocusRoomController {
  private roomId: string
  private vibe: VibeId = 'all'
  private timer: RoomTimerState = defaultRoomTimer()
  private readonly state: FocusRoomState

  constructor(roomId: string, state: FocusRoomState) {
    this.roomId = roomId
    this.state = state
  }

  private snapshot(count: number): string {
    const snap: RoomSnapshot = {
      type: 'state',
      room: this.roomId,
      count,
      vibe: this.vibe,
      timer: this.timer,
    }
    return encodeRoomMessage(snap)
  }

  private broadcast(sockets: readonly PresenceSocket[]): void {
    const payload = this.snapshot(sockets.length)
    for (const ws of sockets) safeSend(ws, payload)
  }

  onConnect(): void {
    this.broadcast(this.state.getWebSockets())
  }

  onMessage(message: string | ArrayBuffer): void {
    if (typeof message !== 'string') return
    const parsed = parseRoomClientMessage(message)
    if (!parsed) return
    if (parsed.type === 'vibe') this.vibe = parsed.vibe
    else if (parsed.type === 'timer') this.timer = parsed.timer
    this.broadcast(this.state.getWebSockets())
  }

  onDisconnect(socket: PresenceSocket, code?: number, reason?: string): void {
    safeClose(socket, code, reason)
    const remaining = this.state.getWebSockets().filter((ws) => ws !== socket)
    if (remaining.length === 0) {
      this.vibe = 'all'
      this.timer = defaultRoomTimer()
      return
    }
    this.broadcast(remaining)
  }
}

/** Extracts a valid room id from `/api/room/<id>`, or null. */
export const parseRoomPath = (pathname: string): string | null => {
  if (!pathname.startsWith(ROOM_PATH_PREFIX)) return null
  const id = pathname.slice(ROOM_PATH_PREFIX.length)
  return isValidRoomId(id) ? id : null
}

/** Validates WebSocket upgrade requests for `/api/room/:id` before touching the Durable Object. */
export const handleRoomFetch = (request: Request, env: PresenceEnv): Promise<Response> | Response | null => {
  const url = new URL(request.url)
  if (!url.pathname.startsWith(ROOM_PATH_PREFIX)) return null
  const roomId = parseRoomPath(url.pathname)
  if (!roomId) return new Response('Invalid Room', { status: 400 })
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
    return new Response('Rooms Unavailable', { status: 503 })
  }
  const id = env.PRESENCE.idFromName(`room:${roomId}`)
  return env.PRESENCE.get(id).fetch(request)
}
