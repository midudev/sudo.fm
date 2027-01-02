/**
 * The radio: the audio (stable <audio> elements created outside the UI), the
 * queue (history, upcoming pick, recent tracks) and persistence. The UI only
 * subscribes to it, so DOM updates can never restart the audio.
 *
 * It knows nothing about analytics: it emits lifecycle events that the
 * analytics module listens to.
 */
import { computeLivePosition } from '../../shared/liveRadio.ts'
import { pickNextTrack } from '../../shared/ranking.ts'
import { clearAtmosphereParams, parseAtmosphereParams } from '../../shared/share.ts'
import { trackUrl } from '../../shared/site.ts'
import type { PublicTrack } from '../../shared/types.ts'
import { filterTracksByVibe, parseVibeId, trackMatchesVibe, type ChannelFilter, type VibeId } from '../../shared/vibes.ts'
import { volumeToGain } from '../../shared/volume.ts'
import { t } from '../lib/i18n.ts'
import { createEmitter, createStore } from '../lib/store.ts'
import { local } from '../lib/storage.ts'
import { createDecks } from './decks.ts'

export type PlayerStatus = 'paused' | 'loading' | 'playing'
export type ChangeReason = 'init' | 'restore' | 'share' | 'next' | 'previous' | 'auto' | 'error' | 'pick' | 'live'

export interface RadioState {
  ready: boolean
  track: PublicTrack | null
  vibe: VibeId
  channel: ChannelFilter
  live: boolean
  status: PlayerStatus
  buffering: boolean
  /** Playback has started at least once in this page. */
  started: boolean
  volume: number
  muted: boolean
  /** Short, discreet status message ("Signal lost. Tuning back in…"). */
  notice: string | null
}

export interface RadioOptions {
  /** Returns the set of liked track ids for the local Favorites channel. */
  getLikedIds?: () => Readonly<Record<string, boolean>>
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
/** Crossfade when somebody changes track, and when a track reaches its end. */
const FADE_SKIP_S = 1.2
const FADE_END_S = 2.5
/** The first sound of the visit, while the lights come on. */
const FADE_START_S = 3

/** Position of the slider for somebody new: about 77 % of the gain. */
const DEFAULT_VOLUME = 0.9
/** The lowest step that still sounds. */
const MIN_VOLUME = 0.05

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Signs that somebody is about to press play. Until then, a visit downloads no music. */
const INTENT_EVENTS = ['pointermove', 'pointerdown', 'keydown'] as const

/** Music lives in another host: with the connection already open, the first play does not wait for the handshake. */
const preconnect = (src: string) => {
  const { origin } = new URL(src, window.location.href)
  if (origin === window.location.origin) return
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.crossOrigin = 'anonymous'
  link.href = origin
  document.head.appendChild(link)
}

export const supportsVolumeControl = (): boolean => {
  // iOS ignores element volume: there we only offer mute.
  const probe = new Audio()
  probe.volume = 0.5
  return probe.volume === 0.5
}

export type Radio = ReturnType<typeof createRadio>

export const createRadio = (tracks: readonly PublicTrack[], options: RadioOptions = {}) => {
  const byId = new Map(tracks.map((track) => [track.id, track]))
  const decks = createDecks({ createAudio: () => new Audio(), canFade: supportsVolumeControl() })

  const storedVolume = local.get<number>('volume')
  const preferredVolume = typeof storedVolume === 'number' ? clamp(storedVolume, 0, 1) : DEFAULT_VOLUME
  // Without volume control the music always plays at full volume, and the ambience has to match it.
  const initialVolume = decks.canFade ? preferredVolume : 1
  const initialMuted = local.get<boolean>('muted') === true
  decks.setOutput(volumeToGain(initialVolume), initialMuted)
  const initialVibe = parseVibeId(local.get<string>('vibe'))
  const storedChannel = local.get<string>('channel')
  const initialChannel: ChannelFilter = storedChannel === 'favorites' ? 'favorites' : initialVibe
  const initialLive = local.get<boolean>('live') === true && initialChannel !== 'favorites'

  const state = createStore<RadioState>({
    ready: false,
    track: null,
    vibe: initialVibe,
    channel: initialChannel,
    live: initialLive,
    status: 'paused',
    buffering: false,
    started: false,
    volume: initialVolume,
    muted: initialMuted,
    notice: null,
  })
  const time = createStore<TimeState>({ position: 0, duration: 0 })
  const events = createEmitter<RadioEvents>()

  const back: string[] = []
  const forward: string[] = []
  const failed = new Set<string>()
  /** Every play, oldest first. Kept between visits so each one goes on through the catalog. */
  let recent: string[] = (local.get<string[]>('recent') ?? []).filter((id) => byId.has(id))
  let upcoming: string | null = null
  let pendingSeek: number | null = null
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
    local.set('last', { id: track.id, position: pendingSeek ?? (decks.active.currentTime || 0), at: Date.now() } satisfies LastListen)
  }

  // ─── Selection ────────────────────────────────────────────────────────────

  const activePool = () => {
    const { channel, vibe } = state.get()
    if (channel === 'favorites') {
      const liked = options.getLikedIds?.() ?? {}
      const favs = tracks.filter((track) => liked[track.id] === true)
      if (favs.length > 0) return favs
    }
    return filterTracksByVibe(tracks, vibe)
  }

  const trackMatchesChannel = (track: PublicTrack, channel: ChannelFilter): boolean => {
    if (channel === 'favorites') {
      const liked = options.getLikedIds?.() ?? {}
      return liked[track.id] === true
    }
    return trackMatchesVibe(track, channel)
  }

  const localPick = (): string | null =>
    pickNextTrack(
      activePool().map((t) => ({
        id: t.id,
        createdAt: t.createdAt,
        stats: { impressions: 0, starts: 0, sessions: 0, validPlays: 0, listenSeconds: 0, skips10: 0, skips30: 0, completions: 0, replays: 0, likes: 0, unlikes: 0, duration: t.duration },
      })),
      { current: current()?.id ?? null, recent, exclude: [...failed] },
    )?.id ?? null

  /** Picks the next track locally in 0 ms with zero backend calls. */
  const refreshUpcoming = () => {
    upcoming = localPick()
  }

  const peekNext = (): string | null => {
    const fromHistory = forward.at(-1)
    if (fromHistory && !failed.has(fromHistory)) return fromHistory
    return upcoming && upcoming !== current()?.id && !failed.has(upcoming) ? upcoming : null
  }

  const secondsLeft = (track: PublicTrack) => {
    const { duration, currentTime } = decks.active
    return (Number.isFinite(duration) ? duration : track.duration) - currentTime
  }

  // Warm the next file only when it is about to be needed (end of the track).
  const maybePrefetch = () => {
    const track = current()
    if (!track || decks.active.paused || secondsLeft(track) > PREFETCH_BEFORE_END_S) return
    const nextId = peekNext()
    if (!nextId || nextId === prefetched) return
    if (decks.cue(byId.get(nextId)!.src)) prefetched = nextId
  }

  /** The next track comes in over the last seconds of this one. */
  const maybeCrossfade = () => {
    const track = current()
    const { paused, seeking, currentTime } = decks.active
    if (!decks.canFade || !track || paused || seeking || secondsLeft(track) > FADE_END_S) return
    if (!(peekNext() ?? localPick())) return
    events.emit('ended', { position: currentTime })
    next('auto')
  }

  // ─── Playback ─────────────────────────────────────────────────────────────

  const startPlayback = () => {
    const track = current()
    if (!track) return
    const audio = decks.active
    if (audio.error) {
      failed.delete(track.id)
      audio.src = track.src
    }
    const { started } = state.get()
    if (!started) {
      decks.unlock()
      decks.fadeIn(FADE_START_S)
    }
    state.set({ status: 'loading', started: true })
    audio.play().catch((error: unknown) => {
      if (audio !== decks.active) return
      if (error instanceof DOMException && error.name === 'AbortError') return
      state.set({ status: 'paused', buffering: false })
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) return
      // The start screen already asks for the click.
      if (started) notify(t.pressPlay)
      else state.set({ started: false })
    })
  }

  const setTrack = (track: PublicTrack, reason: ChangeReason, { play, position = 0 }: { play: boolean; position?: number }) => {
    const previous = current()
    events.emit('trackchange', { track, previous, reason })

    pendingSeek = position > 0 ? position : null
    decks.load(track.src, play ? (reason === 'auto' ? FADE_END_S : FADE_SKIP_S) : 0)
    const { duration } = decks.active
    time.set({ position, duration: Number.isFinite(duration) ? duration : track.duration })
    state.set({ track, status: play ? 'loading' : 'paused', buffering: false })

    recent = [...recent.filter((id) => id !== track.id), track.id]
    local.set('recent', recent)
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

  const playTrack = (trackId: string) => {
    const target = byId.get(trackId)
    if (!target) return
    const cur = current()
    if (cur?.id === target.id) {
      if (decks.active.paused) startPlayback()
      return
    }
    if (cur) {
      back.push(cur.id)
      if (back.length > 100) back.shift()
    }
    forward.length = 0
    failed.delete(target.id)
    setTrack(target, 'pick', { play: true })
  }

  const tuneLive = (play: boolean, reason: ChangeReason = 'live') => {
    const livePos = computeLivePosition(tracks, state.get().vibe, Date.now())
    if (!livePos) return false
    setTrack(livePos.track, reason, { play, position: livePos.offset })
    return true
  }

  const setLive = (enabled: boolean, silent = false) => {
    if (state.get().live === enabled) return
    if (enabled && state.get().channel === 'favorites') {
      state.set({ channel: state.get().vibe })
      local.set('channel', state.get().vibe)
    }
    local.set('live', enabled)
    state.set({ live: enabled })
    if (!silent) notify(enabled ? t.liveOn : t.liveOff, 2400)
    if (enabled) {
      const wasPlaying = state.get().status !== 'paused'
      tuneLive(wasPlaying)
    }
  }

  const setChannel = (nextChannel: ChannelFilter) => {
    if (state.get().channel === nextChannel) return
    local.set('channel', nextChannel)
    if (nextChannel === 'favorites') {
      state.set({ channel: 'favorites', live: false })
      local.set('live', false)
    } else {
      local.set('vibe', nextChannel)
      state.set({ channel: nextChannel, vibe: nextChannel })
    }
    forward.length = 0
    prefetched = null
    const cur = current()
    const wasPlaying = state.get().status !== 'paused'
    if (state.get().live && nextChannel !== 'favorites') {
      tuneLive(wasPlaying)
      return
    }
    if (cur && !trackMatchesChannel(cur, nextChannel)) {
      const id = localPick()
      if (id && id !== cur.id) {
        back.push(cur.id)
        if (back.length > 100) back.shift()
        setTrack(byId.get(id)!, 'next', { play: wasPlaying })
        return
      }
    }
    refreshUpcoming()
  }

  const setVibe = (nextVibe: VibeId) => setChannel(nextVibe)

  const next = (reason: 'next' | 'auto' | 'error' = 'next', play = true) => {
    if (reason === 'auto' && state.get().live && tuneLive(play, 'auto')) return
    const track = current()
    const id = popPlayable(forward) ?? peekNext() ?? localPick()
    if (!id) {
      state.set({ status: 'paused' })
      notify(t.offAir, 0)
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
      if (decks.active.paused) startPlayback()
      return
    }
    forward.push(track.id)
    setTrack(byId.get(id)!, 'previous', { play: true })
  }

  const play = () => {
    if (current() && decks.active.paused) startPlayback()
  }

  const pause = () => {
    decks.hush()
    if (!decks.active.paused) decks.active.pause()
  }

  const toggle = () => (decks.active.paused ? play() : pause())

  const seek = (seconds: number) => {
    const track = current()
    if (!track) return
    const audio = decks.active
    const duration = Number.isFinite(audio.duration) ? audio.duration : track.duration
    audio.currentTime = clamp(seconds, 0, Math.max(0, duration - 0.25))
    time.set({ position: audio.currentTime })
  }

  const setOutput = (volume: number, muted: boolean) => {
    decks.setOutput(volumeToGain(volume), muted)
    state.set({ volume, muted })
    local.set('volume', volume)
    local.set('muted', muted)
  }

  const setVolume = (volume: number) => {
    const level = clamp(volume, 0, 1)
    setOutput(level, level > 0 ? false : state.get().muted)
  }

  const notifyVolume = () => notify(t.volumeAt(Math.round(state.get().volume * 100)), 1200)

  /** One keyboard step. Turning it down while muted stays silent. */
  const nudgeVolume = (step: number) => {
    const { volume, muted } = state.get()
    if (muted && step < 0) return
    setVolume(Math.round((volume + step) * 20) / 20)
    notifyVolume()
  }

  /** As low as it goes while it still sounds, also when it was muted. */
  const minimizeVolume = () => {
    const { volume } = state.get()
    if (volume > MIN_VOLUME) local.set('volumeBefore', volume)
    setVolume(MIN_VOLUME)
    notifyVolume()
  }

  /** Back to the volume there was before minimizing it. It only ever turns it up. */
  const restoreVolume = () => {
    const before = local.get<number>('volumeBefore')
    if (typeof before !== 'number' || before <= state.get().volume) return
    local.set('volumeBefore', null)
    setVolume(before)
    notifyVolume()
  }

  const toggleMute = () => {
    const { volume, muted } = state.get()
    setOutput(muted && volume === 0 ? 0.5 : volume, !muted)
  }

  // ─── Media element events ─────────────────────────────────────────────────

  for (const audio of decks.elements) {
    // A track that is fading out no longer has a say.
    const on = (type: keyof HTMLMediaElementEventMap, handler: () => void) =>
      audio.addEventListener(type, () => {
        if (audio === decks.active) handler()
      })

    on('playing', () => {
      consecutiveErrors = 0
      state.set({ status: 'playing', buffering: false, started: true })
      const { notice } = state.get()
      if (notice === t.pressPlay || notice === t.retuning) notify(null)
      events.emit('playing', { position: audio.currentTime })
    })
    on('pause', () => {
      if (audio.ended || !audio.paused) return
      state.set({ status: 'paused', buffering: false })
      persistLast()
      events.emit('pause', { position: audio.currentTime })
    })
    on('waiting', () => state.set({ buffering: true }))
    on('canplay', () => state.set({ buffering: false }))
    on('loadedmetadata', () => {
      if (Number.isFinite(audio.duration)) time.set({ duration: audio.duration })
      if (pendingSeek !== null) {
        const target = pendingSeek
        pendingSeek = null
        seek(target)
      }
    })
    on('timeupdate', () => {
      time.set({ position: audio.currentTime })
      if (audio.paused) return
      events.emit('progress', { position: audio.currentTime, rate: audio.playbackRate })
      maybePrefetch()
      maybeCrossfade()
      if (Date.now() - lastPersist > 5000) {
        lastPersist = Date.now()
        persistLast()
      }
    })
    on('seeking', () => events.emit('seeking', {}))
    on('seeked', () => events.emit('seeked', { position: audio.currentTime, playing: !audio.paused }))
    on('ended', () => {
      events.emit('ended', { position: audio.currentTime })
      next('auto')
    })
    on('error', () => {
      const track = current()
      if (!track || !audio.getAttribute('src')) return
      const wasPlaying = state.get().status !== 'paused'
      failed.add(track.id)
      consecutiveErrors++
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS || failed.size >= tracks.length) {
        state.set({ status: 'paused', buffering: false })
        notify(t.signalLost, 0)
        return
      }
      notify(t.retuning)
      setTimeout(() => next('error', wasPlaying), 1200)
    })
  }

  window.addEventListener('pagehide', persistLast)

  // ─── Initial track ────────────────────────────────────────────────────────

  /** Picks the first track: shared link > live broadcast > recent session > ranking. Never autoplays. */
  const init = async () => {
    if (state.get().ready || tracks.length === 0) {
      state.set({ ready: true })
      return
    }
    const url = new URL(window.location.href)
    const parsed = parseAtmosphereParams(url.searchParams)
    const hadParams =
      parsed.track !== undefined ||
      parsed.vibe !== undefined ||
      parsed.scene !== undefined ||
      parsed.crt !== undefined ||
      parsed.live !== undefined ||
      Object.keys(parsed.ambience).length > 0
    if (hadParams) {
      clearAtmosphereParams(url.searchParams)
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }

    if (parsed.vibe) {
      local.set('vibe', parsed.vibe)
      local.set('channel', parsed.vibe)
      state.set({ vibe: parsed.vibe, channel: parsed.vibe })
    }
    if (parsed.live || parsed.room) {
      state.set({ live: true, channel: state.get().vibe })
    }

    const sharedTrack = parsed.track ? byId.get(parsed.track) : undefined
    const last = local.get<LastListen>('last')
    const lastTrack = last ? byId.get(last.id) : undefined

    if (sharedTrack) {
      state.set({ live: false })
      setTrack(sharedTrack, 'share', { play: false })
    } else if (state.get().live && tuneLive(false, 'live')) {
      // Tuned to live broadcast.
    } else if (
      lastTrack &&
      last &&
      trackMatchesChannel(lastTrack, state.get().channel) &&
      Date.now() - last.at < RESTORE_WINDOW_MS &&
      last.position < lastTrack.duration - 20
    ) {
      setTrack(lastTrack, 'restore', { play: false, position: last.position })
    } else {
      const id = localPick()
      if (id) setTrack(byId.get(id)!, 'init', { play: false })
    }
    if (parsed.track && !sharedTrack) notify(t.trackUnavailable, 6000)
    state.set({ ready: true })
    const track = current()
    if (track) preconnect(track.src)
    for (const type of INTENT_EVENTS) window.addEventListener(type, decks.warm, { once: true, passive: true })
  }

  return {
    tracks,
    audioElements: decks.elements,
    state,
    time,
    on: events.on,
    init,
    play,
    pause,
    toggle,
    next: () => next('next'),
    previous,
    playTrack,
    setVibe,
    setChannel,
    setLive,
    tuneLive,
    seek,
    setVolume,
    nudgeVolume,
    minimizeVolume,
    restoreVolume,
    toggleMute,
    notify,
    /** Absolute link that opens the radio on `trackId`, in the language of whoever gets it. */
    shareUrl: (trackId: string) => `${window.location.origin}${trackUrl(trackId)}`,
  }
}
