import { DurableObject } from 'cloudflare:workers'
import { PRESENCE_PING, PRESENCE_PONG } from '../shared/presence.ts'
import { serveHome } from './home.ts'
import { PresenceController, handlePresenceFetch, type PresenceEnv } from './presence.ts'

/**
 * Hibernatable WebSocket room that counts online visitors with $0 idle duration
 * and zero database reads/writes during steady traffic.
 */
export class PresenceRoom extends DurableObject {
  private readonly controller: PresenceController

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Edge-level keepalive replies never wake the Durable Object.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PRESENCE_PING, PRESENCE_PONG))
    this.controller = new PresenceController({
      getWebSockets: () => this.ctx.getWebSockets(),
      setAlarm: (at) => this.ctx.storage.setAlarm(at),
    })
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Upgrade Required', { status: 426, headers: { upgrade: 'websocket' } })
    }
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket]
    this.ctx.acceptWebSocket(server)
    await this.controller.onConnect(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  override webSocketMessage(_ws: WebSocket, _message: string | ArrayBuffer): void {
    // Clients only send keepalive pings handled by setWebSocketAutoResponse.
  }

  override async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    await this.controller.onDisconnect(ws, code, reason)
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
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
    if (!env.ASSETS) return new Response('Not found', { status: 404 })
    return new URL(request.url).pathname === '/' ? serveHome(request, env.ASSETS) : env.ASSETS.fetch(request)
  },
}
