/**
 * Registers the offline Service Worker after load and keeps liked tracks cached
 * for offline listening (flights, trains, flaky Wi-Fi).
 */
export const registerServiceWorker = (): void => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return
  }
  const register = () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

/** Asks the active Service Worker to cache favorite track URLs for offline playback. */
export const cacheFavoriteAudio = (urls: readonly string[]): void => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (connection?.saveData) return
  const target = navigator.serviceWorker.controller
  if (!target || urls.length === 0) return
  target.postMessage({ type: 'CACHE_AUDIO', urls: urls.slice(0, 15) })
}
