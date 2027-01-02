import { describe, expect, it } from 'bun:test'
import { defaultRoomTimer, encodeRoomMessage, generateRoomId, isValidRoomId, parseRoomClientMessage, parseRoomSnapshot } from './room.ts'

describe('room protocol', () => {
  it('generates valid 6-char codes', () => {
    const id = generateRoomId(() => 0.25)
    expect(id).toHaveLength(6)
    expect(isValidRoomId(id)).toBe(true)
    expect(isValidRoomId('../etc')).toBe(false)
    expect(isValidRoomId('ab')).toBe(false)
  })

  it('parses valid client messages and rejects invalid payloads', () => {
    expect(parseRoomClientMessage(encodeRoomMessage({ type: 'vibe', vibe: 'study' }))).toEqual({ type: 'vibe', vibe: 'study' })
    const timer = defaultRoomTimer()
    expect(parseRoomClientMessage(encodeRoomMessage({ type: 'timer', timer }))).toEqual({ type: 'timer', timer })
    expect(parseRoomClientMessage('{"type":"vibe","vibe":"bogus"}')).toBeNull()
    expect(parseRoomClientMessage('not json')).toBeNull()
  })

  it('round-trips room state snapshots', () => {
    const snap = { type: 'state' as const, room: 'cafe99', count: 4, vibe: 'night' as const, timer: defaultRoomTimer() }
    expect(parseRoomSnapshot(encodeRoomMessage(snap))).toEqual(snap)
  })
})
