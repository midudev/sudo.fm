import { describe, expect, it } from 'bun:test'
import {
  PRESENCE_BROADCAST_INTERVAL_MS,
  PRESENCE_PONG,
  PRESENCE_RECONNECT_BASE_MS,
  PRESENCE_RECONNECT_MAX_MS,
  decideBroadcast,
  encodePresenceCount,
  formatOnlineCount,
  isSameOriginWebSocket,
  nextReconnectDelay,
  parsePresenceMessage,
  spokenOnlineCount,
} from './presence.ts'

describe('presence codec', () => {
  it('encodes non-negative integers and clamps invalid counts', () => {
    expect(encodePresenceCount(0)).toBe('0')
    expect(encodePresenceCount(42)).toBe('42')
    expect(encodePresenceCount(12.9)).toBe('12')
    expect(encodePresenceCount(-5)).toBe('0')
    expect(encodePresenceCount(Number.NaN)).toBe('0')
  })

  it('parses valid count frames and ignores pongs or malformed frames', () => {
    expect(parsePresenceMessage('0')).toBe(0)
    expect(parsePresenceMessage('128')).toBe(128)
    expect(parsePresenceMessage(PRESENCE_PONG)).toBeNull()
    expect(parsePresenceMessage('')).toBeNull()
    expect(parsePresenceMessage('-1')).toBeNull()
    expect(parsePresenceMessage('12.5')).toBeNull()
    expect(parsePresenceMessage('99999999')).toBeNull()
    expect(parsePresenceMessage(42)).toBeNull()
  })

  it('formats visible and spoken online counts', () => {
    expect(formatOnlineCount(1, 'es')).toBe('1 online')
    expect(formatOnlineCount(12_345, 'es')).toBe('12.345 online')
    expect(formatOnlineCount(12_345, 'en')).toBe('12,345 online')
    expect(spokenOnlineCount(1, 'es')).toBe('1 visitante online')
    expect(spokenOnlineCount(42, 'es')).toBe('42 visitantes online')
    expect(spokenOnlineCount(1, 'en')).toBe('1 visitor online')
    expect(spokenOnlineCount(42, 'en')).toBe('42 visitors online')
  })
})

describe('decideBroadcast', () => {
  it('skips when the count has not changed', () => {
    expect(
      decideBroadcast({ count: 5, lastBroadcastCount: 5, lastBroadcastAt: 10_000, now: 20_000 }),
    ).toEqual({ action: 'noop' })
  })

  it('broadcasts immediately on first event or after the quiet interval', () => {
    expect(
      decideBroadcast({ count: 1, lastBroadcastCount: null, lastBroadcastAt: 0, now: 1_000 }),
    ).toEqual({ action: 'now' })
    expect(
      decideBroadcast({
        count: 2,
        lastBroadcastCount: 1,
        lastBroadcastAt: 1_000,
        now: 1_000 + PRESENCE_BROADCAST_INTERVAL_MS,
      }),
    ).toEqual({ action: 'now' })
  })

  it('defers during a burst until the interval expires', () => {
    expect(
      decideBroadcast({
        count: 3,
        lastBroadcastCount: 2,
        lastBroadcastAt: 10_000,
        now: 10_500,
      }),
    ).toEqual({ action: 'defer', at: 10_000 + PRESENCE_BROADCAST_INTERVAL_MS })
  })
})

describe('nextReconnectDelay', () => {
  it('grows exponentially with jitter and respects the ceiling', () => {
    expect(nextReconnectDelay(0, 0.5)).toBe(PRESENCE_RECONNECT_BASE_MS)
    expect(nextReconnectDelay(1, 0.5)).toBe(PRESENCE_RECONNECT_BASE_MS * 2)
    expect(nextReconnectDelay(2, 0)).toBe(Math.round(PRESENCE_RECONNECT_BASE_MS * 4 * 0.75))
    expect(nextReconnectDelay(20, 0.5)).toBe(PRESENCE_RECONNECT_MAX_MS)
    expect(nextReconnectDelay(20, 1)).toBe(Math.round(PRESENCE_RECONNECT_MAX_MS * 1.25))
  })
})

describe('isSameOriginWebSocket', () => {
  it('accepts matching http, https, ws and wss origins and rejects foreign or missing ones', () => {
    expect(isSameOriginWebSocket('https://sudo.fm', 'https://sudo.fm/api/online')).toBe(true)
    expect(isSameOriginWebSocket('https://sudo.fm', 'wss://sudo.fm/api/online')).toBe(true)
    expect(isSameOriginWebSocket('http://localhost:5173', 'http://localhost:5173/api/online')).toBe(true)
    expect(isSameOriginWebSocket('http://localhost:5173', 'ws://localhost:5173/api/online')).toBe(true)
    expect(isSameOriginWebSocket('https://evil.example', 'https://sudo.fm/api/online')).toBe(false)
    expect(isSameOriginWebSocket(null, 'https://sudo.fm/api/online')).toBe(false)
  })
})
