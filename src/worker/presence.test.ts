import { describe, expect, it } from 'bun:test'
import { PRESENCE_PATH } from '../shared/presence.ts'
import { PresenceController, handlePresenceFetch, type PresenceEnv, type PresenceSocket } from './presence.ts'

const createSocket = (): PresenceSocket & { sent: string[]; closed: { code?: number; reason?: string }[] } => {
  const sent: string[] = []
  const closed: { code?: number; reason?: string }[] = []
  return {
    sent,
    closed,
    send(message) {
      sent.push(message)
    },
    close(code, reason) {
      closed.push({ code, reason })
    },
  }
}

const createHarness = (intervalMs = 3_000) => {
  let time = 10_000
  const sockets: ReturnType<typeof createSocket>[] = []
  const alarms: number[] = []
  const controller = new PresenceController(
    {
      getWebSockets: () => sockets,
      setAlarm: (at) => {
        alarms.push(at)
      },
    },
    { now: () => time, intervalMs },
  )
  return {
    sockets,
    alarms,
    controller,
    advance(ms: number) {
      time += ms
    },
    async connect() {
      const ws = createSocket()
      sockets.push(ws)
      await controller.onConnect(ws)
      return ws
    },
    async disconnect(ws: ReturnType<typeof createSocket>, code?: number, reason?: string) {
      await controller.onDisconnect(ws, code, reason)
      const index = sockets.indexOf(ws)
      if (index !== -1) sockets.splice(index, 1)
    },
  }
}

describe('PresenceController', () => {
  it('broadcasts immediately during steady traffic with zero alarms', async () => {
    const h = createHarness()
    const a = await h.connect()
    expect(a.sent).toEqual(['1'])
    expect(h.alarms).toEqual([])

    h.advance(5_000)
    const b = await h.connect()
    expect(b.sent).toEqual(['2'])
    expect(a.sent).toEqual(['1', '2'])
    expect(h.alarms).toEqual([])

    h.advance(5_000)
    await h.disconnect(b, 1000, 'bye')
    expect(a.sent).toEqual(['1', '2', '1'])
    expect(b.closed).toEqual([{ code: 1000, reason: 'bye' }])
    expect(h.alarms).toEqual([])
  })

  it('coalesces burst joins into a single alarm while new sockets still get immediate counts', async () => {
    const h = createHarness(3_000)
    const a = await h.connect()
    expect(a.sent).toEqual(['1'])

    h.advance(200)
    const b = await h.connect()
    h.advance(200)
    const c = await h.connect()

    // New arrivals see the exact count immediately; earlier sockets wait for one coalesced broadcast.
    expect(b.sent).toEqual(['2'])
    expect(c.sent).toEqual(['3'])
    expect(a.sent).toEqual(['1'])
    expect(h.alarms).toEqual([13_000])

    h.advance(2_600)
    await h.controller.onAlarm()
    expect(a.sent).toEqual(['1', '3'])
    expect(b.sent).toEqual(['2', '3'])
    expect(c.sent).toEqual(['3', '3'])
  })

  it('skips alarm broadcast when joins and leaves cancel out before the window expires', async () => {
    const h = createHarness(3_000)
    const a = await h.connect()
    h.advance(500)
    const b = await h.connect()
    h.advance(500)
    await h.disconnect(b, 1006)

    // Invalid close code 1006 is normalized to a parameterless close.
    expect(b.closed).toEqual([{ code: undefined, reason: undefined }])
    expect(h.alarms).toEqual([13_000])

    h.advance(2_000)
    await h.controller.onAlarm()
    // Count returned to 1, matching lastBroadcastCount, so zero redundant frames go out.
    expect(a.sent).toEqual(['1'])
  })

  it('does not schedule alarms when the last visitor leaves', async () => {
    const h = createHarness(3_000)
    const a = await h.connect()
    h.advance(100)
    await h.disconnect(a, 1000)
    expect(h.alarms).toEqual([])
  })
})

describe('handlePresenceFetch', () => {
  const makeEnv = (): { env: PresenceEnv; forwarded: Request[] } => {
    const forwarded: Request[] = []
    const env: PresenceEnv = {
      PRESENCE: {
        idFromName: (name: string) => name as unknown as DurableObjectId,
        get: () =>
          ({
            fetch: async (req: Request) => {
              forwarded.push(req)
              return new Response('upgraded', { status: 200 })
            },
          }) as unknown as DurableObjectStub,
      } as unknown as DurableObjectNamespace,
    }
    return { env, forwarded }
  }

  it('ignores non-presence paths', () => {
    const { env } = makeEnv()
    expect(handlePresenceFetch(new Request('https://sudo.fm/'), env)).toBeNull()
  })

  it('rejects non-GET, non-WebSocket, and cross-origin requests before touching the DO', async () => {
    const { env, forwarded } = makeEnv()

    const post = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, { method: 'POST', headers: { upgrade: 'websocket', origin: 'https://sudo.fm' } }),
      env,
    )
    expect(post?.status).toBe(405)

    const plainGet = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, { headers: { origin: 'https://sudo.fm' } }),
      env,
    )
    expect(plainGet?.status).toBe(426)

    const crossOrigin = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, { headers: { upgrade: 'websocket', origin: 'https://evil.example' } }),
      env,
    )
    expect(crossOrigin?.status).toBe(403)

    const missingOrigin = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, { headers: { upgrade: 'websocket' } }),
      env,
    )
    expect(missingOrigin?.status).toBe(403)
    expect(forwarded).toHaveLength(0)
  })

  it('forwards valid same-origin WebSocket upgrades to the Durable Object', async () => {
    const { env, forwarded } = makeEnv()
    const res = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, {
        headers: { upgrade: 'websocket', origin: 'https://sudo.fm' },
      }),
      env,
    )
    expect(res?.status).toBe(200)
    expect(forwarded).toHaveLength(1)
  })

  it('returns 503 when PRESENCE binding is missing', async () => {
    const res = await handlePresenceFetch(
      new Request(`https://sudo.fm${PRESENCE_PATH}`, {
        headers: { upgrade: 'websocket', origin: 'https://sudo.fm' },
      }),
      {},
    )
    expect(res?.status).toBe(503)
  })
})
