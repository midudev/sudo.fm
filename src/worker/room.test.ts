import { describe, expect, it } from 'bun:test'
import { defaultRoomTimer, encodeRoomMessage, parseRoomSnapshot } from '../shared/room.ts'
import type { PresenceSocket } from './presence.ts'
import { FocusRoomController, handleRoomFetch, parseRoomPath } from './room.ts'

const makeSocket = (): PresenceSocket & { sent: string[]; closed: boolean } => {
  const sock = {
    sent: [] as string[],
    closed: false,
    send(msg: string) {
      sock.sent.push(msg)
    },
    close() {
      sock.closed = true
    },
  }
  return sock
}

describe('FocusRoomController', () => {
  it('syncs participant count, channel, and timer across peers', () => {
    const sockets: PresenceSocket[] = []
    const controller = new FocusRoomController('study9', { getWebSockets: () => sockets })

    const a = makeSocket()
    sockets.push(a)
    controller.onConnect()
    expect(parseRoomSnapshot(a.sent.at(-1))?.count).toBe(1)

    const b = makeSocket()
    sockets.push(b)
    controller.onConnect()
    expect(parseRoomSnapshot(a.sent.at(-1))?.count).toBe(2)
    expect(parseRoomSnapshot(b.sent.at(-1))?.count).toBe(2)

    controller.onMessage(encodeRoomMessage({ type: 'vibe', vibe: 'ambient' }))
    expect(parseRoomSnapshot(b.sent.at(-1))?.vibe).toBe('ambient')

    const timer = { ...defaultRoomTimer(), running: true, endsAt: 1_800_000_000_000 }
    controller.onMessage(encodeRoomMessage({ type: 'timer', timer }))
    expect(parseRoomSnapshot(a.sent.at(-1))?.timer).toEqual(timer)

    sockets.splice(sockets.indexOf(a), 1)
    controller.onDisconnect(a, 1000, 'bye')
    expect(parseRoomSnapshot(b.sent.at(-1))?.count).toBe(1)
  })
})

describe('handleRoomFetch', () => {
  it('parses room paths and validates upgrade + same-origin headers', () => {
    expect(parseRoomPath('/api/room/dev42a')).toBe('dev42a')
    expect(parseRoomPath('/api/room/bad!')).toBeNull()

    const bad = handleRoomFetch(new Request('https://sudo.fm/api/room/!!'), {})
    expect(bad instanceof Response && bad.status).toBe(400)

    const noUpgrade = handleRoomFetch(new Request('https://sudo.fm/api/room/dev42a'), {})
    expect(noUpgrade instanceof Response && noUpgrade.status).toBe(426)

    const crossOrigin = handleRoomFetch(
      new Request('https://sudo.fm/api/room/dev42a', {
        headers: { upgrade: 'websocket', origin: 'https://evil.example' },
      }),
      {},
    )
    expect(crossOrigin instanceof Response && crossOrigin.status).toBe(403)
  })
})
