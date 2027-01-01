import { describe, expect, it } from 'bun:test'
import { serveHome } from './home.ts'

const visit = async (headers: Record<string, string>, response = () => new Response('page', { headers: { etag: '"a"' } })) => {
  const asked: Request[] = []
  const assets = {
    fetch: async (input: RequestInfo | URL) => {
      asked.push(input as Request)
      return response()
    },
  }
  const result = await serveHome(new Request('https://sudo.fm/?track=night-owl', { headers }), assets as unknown as Fetcher)
  return { result, asked: asked[0]! }
}

describe('serveHome', () => {
  it('asks for the page in the language of the visitor', async () => {
    expect((await visit({ 'accept-language': 'es-ES,es;q=0.9' })).asked.url).toBe('https://sudo.fm/es')
    expect((await visit({ 'accept-language': 'de' })).asked.url).toBe('https://sudo.fm/en')
    expect((await visit({ 'accept-language': 'es', cookie: 'lang=en' })).asked.url).toBe('https://sudo.fm/en')
  })

  it('tells caches that the answer depends on it, and keeps the rest', async () => {
    const { result } = await visit({})
    expect(result.headers.get('vary')).toBe('Accept-Language, Cookie')
    expect(result.headers.get('etag')).toBe('"a"')
    expect(await result.text()).toBe('page')
  })

  it('lets the browser reuse the page it already has', async () => {
    const { result, asked } = await visit({ 'if-none-match': '"a"' }, () => new Response(null, { status: 304 }))
    expect(asked.headers.get('if-none-match')).toBe('"a"')
    expect(result.status).toBe(304)
  })
})
