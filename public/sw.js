/**
 * Service Worker for sudo.fm PWA + offline playback.
 *
 * - Caches app shell, immutable /assets/*, /fonts/*, /covers/*, and /ambience/* loops.
 * - Serves /catalog.json with stale-while-revalidate so new tracks propagate cleanly.
 * - Caches played and favorited tracks sequentially in a bounded LRU audio cache
 *   and synthesizes 206 Partial Content responses for Range requests (Safari/WebKit safe).
 */
const SHELL_CACHE = 'sudo-fm-shell-v2'
const AUDIO_CACHE = 'sudo-fm-audio-v1'
const MAX_AUDIO_ENTRIES = 15

const PRECACHE = ['/favicon.svg', '/artwork-192.png', '/artwork-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

const trimCache = async (cacheName, maxEntries) => {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= maxEntries) return
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)))
}

const cacheAudioUrl = async (url) => {
  try {
    const cache = await caches.open(AUDIO_CACHE)
    const existing = await cache.match(url)
    if (existing) return
    const response = await fetch(url, { mode: 'cors' })
    if (response.ok && response.status === 200) {
      await cache.put(url, response)
      await trimCache(AUDIO_CACHE, MAX_AUDIO_ENTRIES)
    }
  } catch {
    // Ignore offline or CORS errors cleanly.
  }
}

/** Downloads favorites sequentially so background caching never starves active playback. */
const cacheAudioSequentially = async (urls) => {
  for (const url of urls.slice(0, MAX_AUDIO_ENTRIES)) {
    await cacheAudioUrl(url)
  }
}

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || data.type !== 'CACHE_AUDIO' || !Array.isArray(data.urls)) return
  event.waitUntil(cacheAudioSequentially(data.urls))
})

const isAudioRequest = (url) =>
  url.pathname.startsWith('/audio/') || url.hostname === 'audio.sudo.fm'

const isStaticAsset = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/ambience/') ||
    url.pathname.startsWith('/covers/'))

/** Builds a valid 206 Partial Content response from a cached full 200 audio response. */
const respondWithRange = async (cached, rangeHeader) => {
  if (!rangeHeader) return cached
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
  if (!match || (!match[1] && !match[2])) return cached

  const buffer = await cached.arrayBuffer()
  const total = buffer.byteLength
  let start = 0
  let end = total - 1
  if (match[1]) {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1
  } else {
    start = Math.max(0, total - Number(match[2]))
  }

  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': `bytes */${total}` },
    })
  }

  const slice = buffer.slice(start, end + 1)
  const headers = new Headers(cached.headers)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`)
  headers.set('Content-Length', String(slice.byteLength))
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers,
  })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Never intercept WebSocket/API endpoints.
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return

  // Audio files: serve from cache with Range support (Safari-safe), otherwise fetch from network.
  if (isAudioRequest(url)) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request.url)
        if (cached) return respondWithRange(cached, request.headers.get('range'))
        const response = await fetch(request)
        if (response.ok && response.status === 200 && !request.headers.has('range')) {
          void cache.put(request.url, response.clone()).then(() => trimCache(AUDIO_CACHE, MAX_AUDIO_ENTRIES))
        }
        return response
      }),
    )
    return
  }

  // Catalog JSON: stale-while-revalidate so new tracks propagate without blocking offline loads.
  if (url.origin === self.location.origin && url.pathname === '/catalog.json') {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const network = fetch(request)
          .then((response) => {
            if (response.ok) void cache.put(request, response.clone())
            return response
          })
          .catch(() => null)
        if (cached) {
          event.waitUntil(network)
          return cached
        }
        return (await network) || Response.error()
      }),
    )
    return
  }

  // Immutable assets, fonts, covers, ambience loops: cache-first.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) void cache.put(request, response.clone())
        return response
      }),
    )
    return
  }

  // HTML navigations: network-first with offline cache fallback.
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            void caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE)
          return (await cache.match(request)) || (await cache.match('/')) || Response.error()
        }),
    )
  }
})
