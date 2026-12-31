/**
 * The radio: one stable <audio> element created outside React, the queue
 * (history, upcoming pick, recent tracks) and persistence. React only
 * subscribes to it, so re-renders can never restart the audio.
 *
 * It knows nothing about analytics: it emits lifecycle events that the
 * analytics module listens to.
 */
import { pickNextTrack } from '../../shared/ranking.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { createEmitter, createStore } from '../lib/store.ts'
import { local, session } from '../lib/storage.ts'

export type PlayerStatus = 'paused' | 'loading' | 'playing'
export type ChangeReason = 'init' | 'restore' | 'share' | 'next' | 'previous' | 'auto' | 'error'

export interface RadioState {
  ready: boolean
  track: PublicTrack | null
  status: PlayerStatus
  buffering: boolean
  /** Playback has started at least once in this page. */
  started: boolean
  volume: number
  muted: boolean
  /** Short, discreet status message ("signal lost — retuning…"). */
  notice: string | null
}

export interface TimeState {
  position: number
  duration: number
}

export type RadioEvents = {
  trackchange: { track: PublicTrack; previous: PublicTrack | null; reason: ChangeReason }
  playing: { position: number }
  pause: { position: number }
  progress: { position: number; rate: number }
  seeking: Record<string, never>
  seeked: { position: number; playing: boolean }
  ended: { position: number }
}

interface LastListen {
  id: string
  position: number
  at: number
}

const RESTORE_WINDOW_MS = 6 * 3_600_000
const PREFETCH_BEFORE_END_S = 20
const MAX_CONSECUTIVE_ERRORS = 3

const NOTICE_PRESS_PLAY = 'press play to tune in'
const NOTICE_RETUNING = 'signal lost — retuning…'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const supportsVolumeControl = (): boolean => {
  // iOS ignores element volume: there we only offer mute.
  const probe = new Audio()
  probe.volume = 0.5
  return probe.volume === 0.5
}

export type Radio = ReturnType<typeof createRadio>

export const createRadio = (tracks: readonly PublicTrack[]) => {
  const byId = new Map(tracks.map((track) => [track.id, track]))
  const audio = new Audio()
  audio.preload = 'metadata'

  const storedVolume = local.get<number>('volume')
  audio.volume = typeof storedVolume === 'number' ? clamp(storedVolume, 0, 1) : 0.8
  audio.muted = local.get<boolean>('muted') === true

  const state = createStore<RadioState>({
    ready: false,
    track: null,
    status: 'paused',
    buffering: false,
    started: false,
    volume: audio.volume,
    muted: audio.muted,
    notice: null,
  })
  const time = createStore<TimeState>({ position: 0, duration: 0 })
  const events = createEmitter<RadioEvents>()

  const back: string[] = []
  const forward: string[] = []
  const failed = new Set<string>()
  let recent: string[] = (session.get<string[]>('recent') ?? []).filter((id) => byId.has(id))
  let upcoming: string | null = null
  let upcomingRequest: AbortController | null = null
  let pendingSeek: number | null = null
  let prefetcher: HTMLAudioElement | null = null
  let prefetched: string | null = null
  let consecutiveErrors = 0
  let lastPersist = 0
  let noticeTimer: ReturnType<typeof setTimeout> | undefined

  const current = () => state.get().track

  const notify = (notice: string | null, ttl = 4000) => {
    clearTimeout(noticeTimer)
    state.set({ notice })
    if (notice && ttl > 0) noticeTimer = setTimeout(() => state.set({ notice: null }), ttl)
  }

  const persistLast = () => {
    const track = current()
    if (!track) return
    local.set('last', { id: track.id, position: audio.currentTime || 0, at: Date.now() } satisfies LastListen)
  }

  // ─── Selection ────────────────────────────────────────────────────────────

  const localPick = (): string | null =>
    pickNextTrack(
      tracks.map((t) => ({
        id: t.id,
        createdAt: t.createdAt,
        stats: { impressions: 0, starts: 0, sessions: 0, validPlays: 0, listenSeconds: 0, skips10: 0, skips30: 0, completions: 0, replays: 0, likes: 0, unlikes: 0, duration: t.duration },
      })),
      { current: current()?.id ?? null, recent, exclude: [...failed] },
    )?.id ?? null

  const fetchPick = async (signal: AbortSignal): Promise<string | null> => {
    const params = new URLSearchParams()
    const track = current()
    if (track) params.set('current', track.id)
    if (recent.length) params.set('recent', recent.slice(-10).join(','))
    if (failed.size) params.set('exclude', [...failed].join(','))
    const response = await fetch(`/api/next?${params}`, { signal })
    if (!response.ok) return null
    const { id } = (await response.json()) as { id?: string }
    return id && byId.has(id) && !failed.has(id) ? id : null
  }

  /** Asks the server for the next pick in advance so "next" is instant. */
  const refreshUpcoming = () => {
    upcomingRequest?.abort()
    upcoming = null
    const controller = new AbortController()
    upcomingRequest = controller
    fetchPick(controller.signal)
      .then((id) => {
        if (upcomingRequest === controller) upcoming = id
      })
      .catch(() => {})
  }

  const peekNext = (): string | null => {
    const fromHistory = forward.at(-1)
    if (fromHistory && !failed.has(fromHistory)) return fromHistory
    return upcoming && upcoming !== current()?.id && !failed.has(upcoming) ? upcoming : null
  }

  // Warm the next file only when it is about to be needed (end of the track).
  const maybePrefetch = () => {
    const track = current()
    if (!track || audio.paused) return
    const remaining = (Number.isFinite(audio.duration) ? audio.duration : track.duration) - audio.currentTime
    if (remaining > PREFETCH_BEFORE_END_S) return
    const nextId = peekNext()
    if (!nextId || nextId === prefetched) return
    prefetched = nextId
    prefetcher ??= Object.assign(new Audio(), { preload: 'auto', muted: true })
    prefetcher.src = byId.get(nextId)!.src
  }

  // ─── Playback ─────────────────────────────────────────────────────────────

  const startPlayback = () => {
    const track = current()
    if (!track) return
    if (audio.error) {
      failed.delete(track.id)
      audio.src = track.src
    }
    state.set({ status: 'loading', started: true })
    audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      state.set({ status: 'paused', buffering: false })
      if (error instanceof DOMException && error.name === 'NotAllowedError') notify(NOTICE_PRESS_PLAY)
    })
  }

  const setTrack = (track: PublicTrack, reason: ChangeReason, { play, position = 0 }: { play: boolean; position?: number }) => {
    const previous = current()
    events.emit('trackchange', { track, previous, reason })

    pendingSeek = position > 0 ? position : null
    audio.src = track.src
    time.set({ position, duration: track.duration })
    state.set({ track, status: play ? 'loading' : 'paused', buffering: false })

    recent = [...recent.filter((id) => id !== track.id), track.id].slice(-20)
    session.set('recent', recent)
    persistLast()
    prefetched = null
    refreshUpcoming()
    if (play) startPlayback()
  }

  /** Pops the most recent id that is still playable. */
  const popPlayable = (stack: string[]): string | null => {
    while (stack.length > 0) {
      const id = stack.pop()!
      if (byId.has(id) && !failed.has(id)) return id
    }
    return null
  }

  const next = (reason: 'next' | 'auto' | 'error' = 'next', play = true) => {
    const track = current()
    const id = popPlayable(forward) ?? peekNext() ?? localPick()
    if (!id) {
      state.set({ status: 'paused' })
      notify('off air', 0)
      return
    }
    if (track) back.push(track.id)
    if (back.length > 100) back.shift()
    setTrack(byId.get(id)!, reason, { play })
  }

  /** Back to the previous track of the session, or to the start of this one. */
  const previous = () => {
    const track = current()
    if (!track) return
    const id = popPlayable(back)
    if (!id) {
      seek(0)
      if (audio.paused) startPlayback()
      return
    }
    forward.push(track.id)
    setTrack(byId.get(id)!, 'previous', { play: true })
  }

  const play = () => {
    if (current() && audio.paused) startPlayback()
  }

  const pause = () => {
    if (!audio.paused) audio.pause()
  }

  const toggle = () => (audio.paused ? play() : pause())

  const seek = (seconds: number) => {
    const track = current()
    if (!track) return
    const duration = Number.isFinite(audio.duration) ? audio.duration : track.duration
    audio.currentTime = clamp(seconds, 0, Math.max(0, duration - 0.25))
    time.set({ position: audio.currentTime })
  }

  const setVolume = (volume: number) => {
    audio.volume = clamp(volume, 0, 1)
    if (audio.volume > 0 && audio.muted) audio.muted = false
    local.set('volume', audio.volume)
  }

  const toggleMute = () => {
    audio.muted = !audio.muted
    if (!audio.muted && audio.volume === 0) audio.volume = 0.5
    local.set('muted', audio.muted)
  }

  // ─── Media element events ─────────────────────────────────────────────────

  audio.addEventListener('playing', () => {
    consecutiveErrors = 0
    state.set({ status: 'playing', buffering: false, started: true })
    const { notice } = state.get()
    if (notice === NOTICE_PRESS_PLAY || notice === NOTICE_RETUNING) notify(null)
    events.emit('playing', { position: audio.currentTime })
  })
  audio.addEventListener('pause', () => {
    if (audio.ended) return
    state.set({ status: 'paused', buffering: false })
    persistLast()
    events.emit('pause', { position: audio.currentTime })
  })
  audio.addEventListener('waiting', () => state.set({ buffering: true }))
  audio.addEventListener('canplay', () => state.set({ buffering: false }))
  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration)) time.set({ duration: audio.duration })
    if (pendingSeek !== null) {
      const target = pendingSeek
      pendingSeek = null
      seek(target)
    }
  })
  audio.addEventListener('timeupdate', () => {
    time.set({ position: audio.currentTime })
    if (audio.paused) return
    events.emit('progress', { position: audio.currentTime, rate: audio.playbackRate })
    maybePrefetch()
    if (Date.now() - lastPersist > 5000) {
      lastPersist = Date.now()
      persistLast()
    }
  })
  audio.addEventListener('seeking', () => events.emit('seeking', {}))
  audio.addEventListener('seeked', () => events.emit('seeked', { position: audio.currentTime, playing: !audio.paused }))
  audio.addEventListener('ended', () => {
    events.emit('ended', { position: audio.currentTime })
    next('auto')
  })
  audio.addEventListener('volumechange', () => state.set({ volume: audio.volume, muted: audio.muted }))
  audio.addEventListener('error', () => {
    const track = current()
    if (!track || !audio.getAttribute('src')) return
    const wasPlaying = state.get().status !== 'paused'
    failed.add(track.id)
    consecutiveErrors++
    if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS || failed.size >= tracks.length) {
      state.set({ status: 'paused', buffering: false })
      notify('signal lost — check your connection and press play', 0)
      return
    }
    notify(NOTICE_RETUNING)
    setTimeout(() => next('error', wasPlaying), 1200)
  })

  window.addEventListener('pagehide', persistLast)

  // ─── Initial track ────────────────────────────────────────────────────────

  /** Picks the first track: shared link > recent session > server pick. Never autoplays. */
  const init = async () => {
    if (state.get().ready || tracks.length === 0) {
      state.set({ ready: true })
      return
    }
    const url = new URL(window.location.href)
    const shared = url.searchParams.get('track')
    if (shared !== null) {
      url.searchParams.delete('track')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }

    const sharedTrack = shared ? byId.get(shared) : undefined
    const last = local.get<LastListen>('last')
    const lastTrack = last ? byId.get(last.id) : undefined

    if (sharedTrack) {
      setTrack(sharedTrack, 'share', { play: false })
    } else if (lastTrack && last && Date.now() - last.at < RESTORE_WINDOW_MS && last.position < lastTrack.duration - 20) {
      setTrack(lastTrack, 'restore', { play: false, position: last.position })
    } else {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 1500)
      const id = (await fetchPick(controller.signal).catch(() => null)) ?? localPick()
      clearTimeout(timeout)
      if (id) setTrack(byId.get(id)!, 'init', { play: false })
    }
    if (shared && !sharedTrack) notify('that track is off air — tuned to another one', 6000)
    state.set({ ready: true })
  }

  return {
    tracks,
    state,
    time,
    on: events.on,
    init,
    play,
    pause,
    toggle,
    next: () => next('next'),
    previous,
    seek,
    setVolume,
    toggleMute,
    notify,
    /** Absolute link that opens the radio on `trackId`. */
    shareUrl: (trackId: string) => `${window.location.origin}/?track=${encodeURIComponent(trackId)}`,
  }
}
