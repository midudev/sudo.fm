import { formatTag, formatTime } from '../lib/format.ts'
import type { Radio } from './radio.ts'

export interface TitleTimerSource {
  state: {
    get(): { running: boolean; remaining: number }
    subscribe(fn: () => void): () => void
  }
}

/**
 * Keeps the OS media controls (lock screen, media keys, headphones) and the
 * tab title in sync with the radio and active focus timer.
 */
export const connectMediaSession = (radio: Radio, timer?: TitleTimerSource): (() => void) => {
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

  const updateTitle = () => {
    const { track, status, started } = radio.state.get()
    const playing = status === 'playing'
    const timerSnap = timer?.state.get()
    const timerPrefix = timerSnap?.running ? `${formatTime(timerSnap.remaining)} · ` : ''
    // Until the music or timer starts, the title belongs to the page: it is the one search engines read.
    if (track && started) {
      document.title = `${timerPrefix}${playing ? '▶ ' : ''}${track.title} · sudo.fm`
    } else if (timerPrefix) {
      document.title = `${timerPrefix}sudo.fm`
    } else {
      document.title = pageTitle
    }
  }

  const sync = () => {
    const { track, status } = radio.state.get()
    const playing = status === 'playing'
    updateTitle()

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

  const unsubRadio = radio.state.subscribe(sync)
  const unsubTimer = timer?.state.subscribe(updateTitle)
  const unsubSeek = radio.on('seeked', updatePosition)
  const unsubChange = radio.on('trackchange', () => queueMicrotask(updatePosition))
  sync()

  return () => {
    unsubRadio()
    unsubTimer?.()
    unsubSeek()
    unsubChange()
  }
}
