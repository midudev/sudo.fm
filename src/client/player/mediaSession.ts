import { formatTag } from '../lib/format.ts'
import type { Radio } from './radio.ts'

const BASE_TITLE = 'ship.fm — instrumental radio for deep focus'

/**
 * Keeps the OS media controls (lock screen, media keys, headphones) and the
 * tab title in sync with the radio.
 */
export const connectMediaSession = (radio: Radio): void => {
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
    const { track, status } = radio.state.get()
    const playing = status === 'playing'
    document.title = track ? `${playing ? '▶ ' : ''}${track.title} · ship.fm` : BASE_TITLE

    if (!mediaSession) return
    if (track && track.id !== lastTrackId) {
      lastTrackId = track.id
      mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: 'ship.fm',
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
