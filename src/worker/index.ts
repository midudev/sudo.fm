import { DurableObject } from 'cloudflare:workers'
import { PRESENCE_PING, PRESENCE_PONG } from '../shared/presence.ts'
import { serveHome } from './home.ts'
import { PresenceController, handlePresenceFetch, type PresenceEnv } from './presence.ts'
import { FocusRoomController, handleRoomFetch, parseRoomPath } from './room.ts'

/**
 * Hibernatable WebSocket room that powers both the global online counter
 * (`/api/online`) and ephemeral Focus Rooms (`/api/room/:id`) with $0 idle
 * duration and zero database reads/writes.
 */
export class PresenceRoom extends DurableObject {
  private readonly controller: PresenceController
  private roomController: FocusRoomController | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Edge-level keepalive replies never wake the Durable Object.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PRESENCE_PING, PRESENCE_PONG))
    this.controller = new PresenceController({
      getWebSockets: () => this.ctx.getWebSockets(),
      setAlarm: (at) => this.ctx.storage.setAlarm(at),
    })
  }

  private ensureRoom(roomId: string): FocusRoomController {
    this.roomController ??= new FocusRoomController(roomId, {
      getWebSockets: () => this.ctx.getWebSockets(),
    })
    return this.roomController
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Upgrade Required', { status: 426, headers: { upgrade: 'websocket' } })
    }
    const roomId = parseRoomPath(new URL(request.url).pathname)
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket]
    this.ctx.acceptWebSocket(server, roomId ? [roomId] : undefined)
    if (roomId) {
      this.ensureRoom(roomId).onConnect()
    } else {
      await this.controller.onConnect(server)
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const tag = this.ctx.getTags(ws)[0]
    if (tag) {
      this.ensureRoom(tag).onMessage(message)
    }
  }

  override async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const tag = this.ctx.getTags(ws)[0]
    if (tag) {
      this.ensureRoom(tag).onDisconnect(ws, code, reason)
      return
    }
    await this.controller.onDisconnect(ws, code, reason)
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    const tag = this.ctx.getTags(ws)[0]
    if (tag) {
      this.ensureRoom(tag).onDisconnect(ws)
      return
    }
    await this.controller.onDisconnect(ws)
  }

  override async alarm(): Promise<void> {
    await this.controller.onAlarm()
  }
}

export default {
  fetch: (request: Request, env: PresenceEnv): Promise<Response> | Response => {
    const presence = handlePresenceFetch(request, env)
    if (presence) return presence
    const room = handleRoomFetch(request, env)
    if (room) return room
    if (!env.ASSETS) return new Response('Not found', { status: 404 })
    return new URL(request.url).pathname === '/' ? serveHome(request, env.ASSETS) : env.ASSETS.fetch(request)
  },
}
