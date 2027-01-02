/**
 * Pure protocol for ephemeral Focus Rooms.
 *
 * Rooms synchronize:
 * - connected participant count
 * - active channel (played in deterministic Live Mode so everyone hears the same song)
 * - shared Pomodoro timer (phase, duration, running, endsAt)
 *
 * Zero accounts, zero chat, zero persistent database writes.
 */
import type { PomodoroPhase } from './pomodoro.ts'
import { isVibeId, type VibeId } from './vibes.ts'

export const ROOM_PATH_PREFIX = '/api/room/'
export const ROOM_ID_PATTERN = /^[a-z0-9]{4,16}$/
export const ROOM_MAX_MESSAGE_BYTES = 512

export interface RoomTimerState {
  phase: PomodoroPhase
  minutes: number
  running: boolean
  /** UTC epoch ms when the countdown ends, or null when paused. */
  endsAt: number | null
  /** Seconds left when paused. */
  remaining: number
}

export interface RoomSnapshot {
  type: 'state'
  room: string
  count: number
  vibe: VibeId
  timer: RoomTimerState
}

export type RoomClientMessage =
  | { type: 'vibe'; vibe: VibeId }
  | { type: 'timer'; timer: RoomTimerState }

export const isValidRoomId = (value: string | null | undefined): value is string =>
  typeof value === 'string' && ROOM_ID_PATTERN.test(value)

/** Generates a friendly, unambiguous 6-char room code (lowercase alphanumeric, no 0/o/1/l). */
export const generateRoomId = (random: () => number = Math.random): string => {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(random() * alphabet.length) % alphabet.length]!
  }
  return out
}

export const defaultRoomTimer = (): RoomTimerState => ({
  phase: 'focus',
  minutes: 25,
  running: false,
  endsAt: null,
  remaining: 25 * 60,
})

const isValidPhase = (value: unknown): value is PomodoroPhase => value === 'focus' || value === 'break'

const parseRoomTimer = (raw: unknown): RoomTimerState | null => {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (!isValidPhase(obj.phase)) return null
  if (typeof obj.minutes !== 'number' || !Number.isFinite(obj.minutes) || obj.minutes < 1 || obj.minutes > 180) return null
  if (typeof obj.running !== 'boolean') return null
  if (typeof obj.remaining !== 'number' || !Number.isFinite(obj.remaining) || obj.remaining < 0 || obj.remaining > 180 * 60) return null
  if (obj.endsAt !== null && (typeof obj.endsAt !== 'number' || !Number.isFinite(obj.endsAt))) return null
  return {
    phase: obj.phase,
    minutes: Math.round(obj.minutes),
    running: obj.running,
    endsAt: obj.running && typeof obj.endsAt === 'number' ? Math.round(obj.endsAt) : null,
    remaining: Math.round(obj.remaining),
  }
}

export const parseRoomClientMessage = (raw: unknown): RoomClientMessage | null => {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > ROOM_MAX_MESSAGE_BYTES) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const obj = parsed as Record<string, unknown>
  if (obj.type === 'vibe' && isVibeId(typeof obj.vibe === 'string' ? obj.vibe : null)) {
    return { type: 'vibe', vibe: obj.vibe as VibeId }
  }
  if (obj.type === 'timer') {
    const timer = parseRoomTimer(obj.timer)
    if (timer) return { type: 'timer', timer }
  }
  return null
}

export const parseRoomSnapshot = (raw: unknown): RoomSnapshot | null => {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > ROOM_MAX_MESSAGE_BYTES * 2) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const obj = parsed as Record<string, unknown>
  if (obj.type !== 'state') return null
  if (!isValidRoomId(typeof obj.room === 'string' ? obj.room : null)) return null
  if (typeof obj.count !== 'number' || !Number.isFinite(obj.count) || obj.count < 0) return null
  if (!isVibeId(typeof obj.vibe === 'string' ? obj.vibe : null)) return null
  const timer = parseRoomTimer(obj.timer)
  if (!timer) return null
  return {
    type: 'state',
    room: obj.room as string,
    count: Math.floor(obj.count),
    vibe: obj.vibe as VibeId,
    timer,
  }
}

export const encodeRoomMessage = (message: RoomClientMessage | RoomSnapshot): string => JSON.stringify(message)
