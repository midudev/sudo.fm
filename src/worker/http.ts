export const json = (data: unknown, status = 200, headers: HeadersInit = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })

export const error = (status: number, code: string, extra: Record<string, unknown> = {}): Response =>
  json({ error: code, ...extra }, status)

/**
 * Rejects cross-site writes. Browsers always send `Origin` on POST/DELETE
 * (fetch and sendBeacon), so a mismatch means another site is posting here.
 */
export const isSameOrigin = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  if (origin) return origin === url.origin
  return request.headers.get('sec-fetch-site') !== 'cross-site'
}

export type JsonBody = { ok: true; value: unknown } | { ok: false; response: Response }

export const readJsonBody = async (request: Request, maxBytes: number): Promise<JsonBody> => {
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > maxBytes) return { ok: false, response: error(413, 'payload_too_large') }
  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxBytes) return { ok: false, response: error(413, 'payload_too_large') }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, response: error(400, 'invalid_json') }
  }
}
