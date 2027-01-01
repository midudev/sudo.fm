import { formatTag } from '../lib/format.ts'
import type { Radio } from './radio.ts'

/**
 * Keeps the OS media controls (lock screen, media keys, headphones) and the
 * tab title in sync with the radio.
 */
export const connectMediaSession = (radio: Radio): void => {
  const pageTitle = document.title
  const mediaSession = 'mediaSession' in navigator ? navigator.mediaSession : null

  if (mediaSession) {
    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => radio.play()],
      ['pause', () => radio.pause()],
      ['stop', () => radio.pause()],
      ['nexttrack', () => radio.next()],
      ['previoustrack', () => radio.previous()],
      ['seekto', (details) => details.seekTime !== undefined && radio.seek(details.seekTime)],
    ]
    for (const [action, handler] of actions) {
      try {
        mediaSession.setActionHandler(action, handler)
      } catch {
        // Unsupported action in this browser.
      }
    }
  }

  const updatePosition = () => {
    if (!mediaSession?.setPositionState) return
    const { position, duration } = radio.time.get()
    if (!(duration > 0)) return
    try {
      mediaSession.setPositionState({ duration, position: Math.min(position, duration), playbackRate: 1 })
    } catch {
      // Invalid state during track changes; the next update fixes it.
    }
  }

  let lastTrackId: string | null = null
  let lastStatus: string | null = null

  const sync = () => {
    const { track, status, started } = radio.state.get()
    const playing = status === 'playing'
    // Until the music starts the title belongs to the page: it is the one search engines read.
    document.title = track && started ? `${playing ? '▶ ' : ''}${track.title} · sudo.fm` : pageTitle

    if (!mediaSession) return
    if (track && track.id !== lastTrackId) {
      lastTrackId = track.id
      mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist ? `${track.artist} · sudo.fm` : 'sudo.fm',
        album: [...track.genres, ...track.moods].map(formatTag).join(' · '),
        artwork: [
          { src: '/artwork-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/artwork-192.png', sizes: '192x192', type: 'image/png' },
        ],
      })
    }
    if (status !== lastStatus) {
      lastStatus = status
      mediaSession.playbackState = playing ? 'playing' : track ? 'paused' : 'none'
      updatePosition()
    }
  }

  radio.state.subscribe(sync)
  radio.on('seeked', updatePosition)
  radio.on('trackchange', () => queueMicrotask(updatePosition))
  sync()
}
