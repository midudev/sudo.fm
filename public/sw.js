/**
 * Service Worker for sudo.fm PWA + offline playback.
 *
 * - Caches app shell, immutable /assets/*, /fonts/*, and /ambience/* loops.
 * - Caches played and favorited tracks in a bounded LRU audio cache so the
 *   radio keeps playing on planes, trains, and offline desks.
 */
const SHELL_CACHE = 'sudo-fm-shell-v1'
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

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || data.type !== 'CACHE_AUDIO' || !Array.isArray(data.urls)) return
  event.waitUntil(Promise.all(data.urls.slice(0, MAX_AUDIO_ENTRIES).map(cacheAudioUrl)))
})

const isAudioRequest = (url) =>
  url.pathname.startsWith('/audio/') || url.hostname === 'audio.sudo.fm'

const isStaticAsset = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/ambience/') ||
    url.pathname.startsWith('/covers/') ||
    url.pathname === '/catalog.json')

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Never intercept WebSocket/API endpoints.
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return

  // Audio files: serve from cache if available (offline-safe), otherwise fetch and cache non-range 200s.
  if (isAudioRequest(url)) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request.url)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok && response.status === 200 && !request.headers.has('range')) {
          void cache.put(request.url, response.clone()).then(() => trimCache(AUDIO_CACHE, MAX_AUDIO_ENTRIES))
        }
        return response
      }),
    )
    return
  }

  // Immutable assets, fonts, ambience loops: cache-first.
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
