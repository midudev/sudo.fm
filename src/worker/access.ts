/**
 * Admin authorization for /api/admin/*.
 *
 * Production: put /admin and /api/admin behind a Cloudflare Access
 * application. Access authenticates at the edge and adds a signed JWT
 * (`Cf-Access-Jwt-Assertion`) that we verify here as defence in depth, so the
 * API stays closed even if the Access policy is misconfigured.
 *
 * Fallbacks: a bearer ADMIN_TOKEN secret (typed into the admin page, never
 * bundled), and ADMIN_DEV_BYPASS for localhost.
 */
import type { AppEnv } from './env.ts'

export type AdminAuth = { ok: true; via: 'access' | 'token' | 'dev' } | { ok: false; status: 401 | 403 | 503; error: string }

interface Jwk extends JsonWebKey {
  kid?: string
}

const CERTS_TTL_MS = 10 * 60_000
const certsCache = new Map<string, { at: number; keys: Jwk[] }>()

const normalizeTeamDomain = (value: string) => value.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')

const base64UrlDecode = (input: string): Uint8Array<ArrayBuffer> => {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

const decodeJson = (part: string): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(base64UrlDecode(part)))
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const getKeys = async (teamDomain: string, fetcher: typeof fetch, force = false): Promise<Jwk[]> => {
  const cached = certsCache.get(teamDomain)
  if (cached && !force && Date.now() - cached.at < CERTS_TTL_MS) return cached.keys
  const response = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`)
  if (!response.ok) throw new Error(`Access certs request failed: ${response.status}`)
  const body = (await response.json()) as { keys?: Jwk[] }
  const keys = body.keys ?? []
  certsCache.set(teamDomain, { at: Date.now(), keys })
  return keys
}

export const verifyAccessJwt = async (
  token: string,
  { teamDomain, audience, now = Date.now(), fetcher = fetch }: { teamDomain: string; audience: string; now?: number; fetcher?: typeof fetch },
): Promise<boolean> => {
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [rawHeader, rawPayload, rawSignature] = parts as [string, string, string]
  const header = decodeJson(rawHeader)
  const payload = decodeJson(rawPayload)
  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string') return false

  const domain = normalizeTeamDomain(teamDomain)
  let jwk = (await getKeys(domain, fetcher)).find((key) => key.kid === header.kid)
  if (!jwk) jwk = (await getKeys(domain, fetcher, true)).find((key) => key.kid === header.kid)
  if (!jwk) return false

  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlDecode(rawSignature),
    new TextEncoder().encode(`${rawHeader}.${rawPayload}`),
  )
  if (!valid) return false

  const seconds = now / 1000
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
  if (!aud.includes(audience)) return false
  if (typeof payload.exp !== 'number' || payload.exp < seconds) return false
  if (typeof payload.nbf === 'number' && payload.nbf > seconds + 60) return false
  if (payload.iss !== `https://${domain}`) return false
  return true
}

const timingSafeEqual = (a: string, b: string): boolean => {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const readCookie = (request: Request, name: string): string | null => {
  const cookie = request.headers.get('cookie') ?? ''
  for (const part of cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=')
  }
  return null
}

export const authorizeAdmin = async (request: Request, env: AppEnv, url: URL): Promise<AdminAuth> => {
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (env.ADMIN_DEV_BYPASS === '1' && isLocal) return { ok: true, via: 'dev' }

  if (env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD) {
    const token = request.headers.get('cf-access-jwt-assertion') ?? readCookie(request, 'CF_Authorization')
    if (token) {
      try {
        if (await verifyAccessJwt(token, { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD })) return { ok: true, via: 'access' }
      } catch (err) {
        console.error('Access JWT verification failed', err)
      }
    }
  }

  if (env.ADMIN_TOKEN) {
    const header = request.headers.get('authorization') ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (token && timingSafeEqual(token, env.ADMIN_TOKEN)) return { ok: true, via: 'token' }
    return { ok: false, status: 401, error: 'unauthorized' }
  }

  if (env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD) return { ok: false, status: 403, error: 'forbidden' }
  return { ok: false, status: 503, error: 'admin_not_configured' }
}
