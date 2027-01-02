/**
 * Lightweight WebSocket client for ephemeral Focus Rooms (`/api/room/:roomId`).
 * Synchronizes participant count, channel (played in Live Mode), and Pomodoro state.
 */
import { PRESENCE_KEEPALIVE_MS, PRESENCE_PING, PRESENCE_PONG, nextReconnectDelay } from '../../shared/presence.ts'
import {
  ROOM_PATH_PREFIX,
  encodeRoomMessage,
  isValidRoomId,
  parseRoomSnapshot,
  type RoomSnapshot,
  type RoomTimerState,
} from '../../shared/room.ts'
import type { VibeId } from '../../shared/vibes.ts'
import { createEmitter, createStore, type Store } from '../lib/store.ts'

export interface RoomClientState {
  room: string | null
  connected: boolean
  count: number
  vibe: VibeId | null
  timer: RoomTimerState | null
}

export type RoomClientEvents = {
  snapshot: RoomSnapshot
}

export interface RoomClient {
  state: Store<RoomClientState>
  on: ReturnType<typeof createEmitter<RoomClientEvents>>['on']
  join: (roomId: string) => void
  leave: () => void
  sendVibe: (vibe: VibeId) => void
  sendTimer: (timer: RoomTimerState) => void
  dispose: () => void
}

const roomSocketUrl = (roomId: string): string =>
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}${ROOM_PATH_PREFIX}${roomId}`

export const createRoomClient = (): RoomClient => {
  const state = createStore<RoomClientState>({
    room: null,
    connected: false,
    count: 0,
    vibe: null,
    timer: null,
  })
  const events = createEmitter<RoomClientEvents>()

  let disposed = false
  let socket: WebSocket | null = null
  let keepaliveId: number | null = null
  let reconnectId: number | null = null
  let attempt = 0

  const clearTimers = () => {
    if (keepaliveId !== null) {
      window.clearInterval(keepaliveId)
      keepaliveId = null
    }
    if (reconnectId !== null) {
      window.clearTimeout(reconnectId)
      reconnectId = null
    }
  }

  const closeSocket = () => {
    clearTimers()
    const current = socket
    socket = null
    if (!current) return
    try {
      if (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING) {
        current.close(1000, 'leave')
      }
    } catch {
      // Ignore already closed.
    }
  }

  const connect = (roomId: string) => {
    if (disposed || typeof WebSocket === 'undefined' || navigator.onLine === false) return
    closeSocket()
    let ws: WebSocket
    try {
      ws = new WebSocket(roomSocketUrl(roomId))
    } catch {
      scheduleReconnect(roomId)
      return
    }
    socket = ws

    ws.addEventListener('open', () => {
      if (disposed || socket !== ws) return
      attempt = 0
      state.set({ connected: true })
      keepaliveId = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(PRESENCE_PING)
      }, PRESENCE_KEEPALIVE_MS)
    })

    ws.addEventListener('message', (event) => {
      if (disposed || socket !== ws || event.data === PRESENCE_PONG) return
      const snap = parseRoomSnapshot(event.data)
      if (!snap) return
      state.set({ count: snap.count, vibe: snap.vibe, timer: snap.timer })
      events.emit('snapshot', snap)
    })

    ws.addEventListener('close', () => {
      if (socket !== ws) return
      clearTimers()
      socket = null
      state.set({ connected: false })
      const active = state.get().room
      if (!disposed && active === roomId) scheduleReconnect(roomId)
    })
  }

  const scheduleReconnect = (roomId: string) => {
    if (disposed || reconnectId !== null) return
    const delay = nextReconnectDelay(attempt++)
    reconnectId = window.setTimeout(() => {
      reconnectId = null
      if (state.get().room === roomId) connect(roomId)
    }, delay)
  }

  const join = (roomId: string) => {
    const clean = roomId.trim().toLowerCase()
    if (!isValidRoomId(clean)) return
    if (state.get().room === clean && socket) return
    attempt = 0
    state.set({ room: clean, connected: false, count: 1 })
    connect(clean)
  }

  const leave = () => {
    closeSocket()
    state.set({ room: null, connected: false, count: 0, vibe: null, timer: null })
  }

  const send = (payload: string) => {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(payload)
  }

  const sendVibe = (vibe: VibeId) => send(encodeRoomMessage({ type: 'vibe', vibe }))
  const sendTimer = (timer: RoomTimerState) => send(encodeRoomMessage({ type: 'timer', timer }))

  const dispose = () => {
    disposed = true
    closeSocket()
  }

  return { state, on: events.on, join, leave, sendVibe, sendTimer, dispose }
}
