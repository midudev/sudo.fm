import { createScope, el, setPresenceAttr } from '../lib/dom.ts'
import { formatTime, spokenTime } from '../lib/format.ts'
import type { Likes } from '../likes.ts'
import { supportsVolumeControl, type Radio } from '../player/radio.ts'
import {
  heartIcon,
  heartOutlineIcon,
  mutedIcon,
  nextIcon,
  pauseIcon,
  playIcon,
  prevIcon,
  speakerIcon,
} from './icons.ts'

interface Options {
  radio: Radio
  likes: Likes
  /** Buttons for everything that is not playback. */
  extraTools: readonly HTMLElement[]
}

const canSetVolume = supportsVolumeControl()

const createTransport = (radio: Radio) => {
  const scope = createScope()

  const prevBtn = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn',
      onClick: radio.previous,
      'aria-label': 'Pista anterior',
      'aria-keyshortcuts': 'ArrowLeft',
      title: 'Anterior (←)',
    },
    prevIcon(),
  )

  const playBtn = el('button', {
    type: 'button',
    className: 'icon-btn play-btn',
    onClick: radio.toggle,
    'aria-keyshortcuts': 'Space',
  })

  const nextBtn = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn',
      onClick: radio.next,
      'aria-label': 'Pista siguiente',
      'aria-keyshortcuts': 'ArrowRight',
      title: 'Siguiente (→)',
    },
    nextIcon(),
  )

  const element = el('div', { className: 'transport' }, prevBtn, playBtn, nextBtn)

  scope.watch(
    radio.state,
    (s) => s.track === null,
    (disabled) => {
      prevBtn.disabled = disabled
      playBtn.disabled = disabled
      nextBtn.disabled = disabled
    },
  )

  let showingPause: boolean | null = null
  scope.watch(
    radio.state,
    (s) => s.status,
    (status) => {
      const showPause = status !== 'paused'
      if (showingPause !== showPause) {
        showingPause = showPause
        playBtn.replaceChildren(showPause ? pauseIcon() : playIcon())
      }
      playBtn.setAttribute('aria-label', showPause ? 'Pausar' : 'Reproducir')
      playBtn.title = showPause ? 'Pausar (espacio)' : 'Reproducir (espacio)'
      setPresenceAttr(playBtn, 'aria-busy', status === 'loading')
    },
  )

  return { element, dispose: scope.dispose }
}

const createLikeButton = (radio: Radio, likes: Likes) => {
  const scope = createScope()
  const button = el('button', {
    type: 'button',
    className: 'icon-btn',
    'aria-keyshortcuts': 'L',
    onClick: () => {
      const track = radio.state.get().track
      if (track) likes.toggle(track.id)
    },
  })

  let showingLiked: boolean | null = null
  const sync = () => {
    const track = radio.state.get().track
    const liked = track ? likes.store.get().liked[track.id] === true : false
    button.disabled = !track
    button.setAttribute('aria-pressed', String(liked))
    button.setAttribute('aria-label', track ? `Favorita: ${track.title}` : 'Favorita')
    button.title = liked ? 'Quitar de favoritas (L)' : 'Guardar en favoritas (L)'
    if (showingLiked !== liked) {
      showingLiked = liked
      button.replaceChildren(liked ? heartIcon() : heartOutlineIcon())
    }
  }

  scope.watch(radio.state, (s) => s.track, sync)
  scope.watch(likes.store, (s) => s.liked, sync)

  return { element: button, dispose: scope.dispose }
}

const createVolume = (radio: Radio) => {
  const scope = createScope()

  const muteBtn = el('button', {
    type: 'button',
    className: 'icon-btn',
    onClick: radio.toggleMute,
    'aria-keyshortcuts': 'M',
  })

  const range = canSetVolume
    ? el('input', {
        className: 'range',
        type: 'range',
        min: 0,
        max: 100,
        step: 5,
        'aria-label': 'Volumen',
        'aria-keyshortcuts': 'ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown',
        title: 'Volumen (↑ ↓, mayús + ↓ al mínimo, mayús + ↑ lo recupera)',
        onInput: (event) => radio.setVolume(Number((event.currentTarget as HTMLInputElement).value) / 100),
      })
    : null

  const element = el('div', { className: 'volume' }, muteBtn, range)

  let showingMuted: boolean | null = null
  const sync = () => {
    const { volume, muted } = radio.state.get()
    const level = muted ? 0 : Math.round(volume * 100)
    const isMuted = level === 0
    muteBtn.setAttribute('aria-label', isMuted ? 'Activar sonido' : 'Silenciar')
    muteBtn.title = isMuted ? 'Activar sonido (M)' : 'Silenciar (M)'
    if (showingMuted !== isMuted) {
      showingMuted = isMuted
      muteBtn.replaceChildren(isMuted ? mutedIcon() : speakerIcon())
    }
    if (range) {
      range.value = String(level)
      range.setAttribute('aria-valuetext', isMuted ? 'silenciado' : `${level}%`)
      range.style.setProperty('--fill', `${level}%`)
    }
  }

  scope.watch(radio.state, (s) => s.volume, sync)
  scope.watch(radio.state, (s) => s.muted, sync)

  return { element, dispose: scope.dispose }
}

/** Updates directly on every timeupdate without touching the rest of the dock. */
const createProgress = (radio: Radio) => {
  const scope = createScope()
  let scrub: number | null = null

  const commit = () => {
    if (scrub === null) return
    const target = scrub
    scrub = null
    radio.seek(target)
    sync()
  }

  const range = el('input', {
    className: 'range',
    type: 'range',
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    'aria-label': 'Posición de la pista',
    onInput: () => {
      scrub = Number(range.value)
      sync()
    },
    onPointerUp: commit,
    onKeyUp: commit,
    onBlur: commit,
  })
  const timeText = el('span', { className: 'progress-time', 'aria-hidden': true })
  const element = el('div', { className: 'progress' }, range, timeText)

  const sync = () => {
    const { position, duration } = radio.time.get()
    const value = scrub ?? position
    const max = duration > 0 ? duration : 1
    const fill = `${Math.min(100, (value / max) * 100)}%`
    element.style.setProperty('--fill', fill)
    range.max = String(max)
    range.value = String(Math.min(value, max))
    range.setAttribute('aria-valuetext', `${spokenTime(value)} de ${spokenTime(duration)}`)
    timeText.textContent = `${formatTime(value)} / ${formatTime(duration)}`
  }

  scope.watch(
    radio.state,
    (s) => s.track !== null,
    (hasTrack) => {
      range.disabled = !hasTrack
    },
  )
  scope.watch(radio.time, (t) => t, sync)

  return { element, dispose: scope.dispose }
}

/** One row: what is playing, how to move through it, and the tools at hand. */
export const createPlayer = ({ radio, likes, extraTools }: Options) => {
  const scope = createScope()

  const nowTitle = el('h2', { className: 'now-title' })
  const nowSub = el('p', { className: 'now-sub', role: 'status' })
  const now = el('div', { className: 'now' }, nowTitle, nowSub)

  const volume = createVolume(radio)
  scope.add(volume.dispose)

  const tools = el('div', { className: 'tools' }, volume.element, ...extraTools)
  const announcer = el('p', { className: 'sr-only', 'aria-live': 'polite' })

  const section = el('section', { className: 'dock', 'aria-label': 'Reproductor' }, now, tools, announcer)

  scope.add(
    radio.on('trackchange', ({ track, reason }) => {
      if (reason !== 'init' && reason !== 'restore' && reason !== 'share') {
        announcer.textContent = `Sonando ahora: ${track.title}${track.artist ? ` de ${track.artist}` : ''}`
      }
    }),
  )

  const syncNow = () => {
    const { ready, track, notice, buffering, status } = radio.state.get()
    const isBuffering = buffering && status !== 'paused'
    const artist = track?.artist ?? 'sudo.fm'
    nowTitle.textContent = track?.title ?? (ready ? 'Fuera del aire' : 'Sintonizando…')
    nowSub.textContent = notice ?? (isBuffering ? 'Cargando…' : artist)
  }

  scope.watch(radio.state, (s) => s.ready, syncNow)
  scope.watch(radio.state, (s) => s.track, syncNow)
  scope.watch(radio.state, (s) => s.notice, syncNow)
  scope.watch(radio.state, (s) => s.buffering && s.status !== 'paused', syncNow)

  let startedParts: { dispose: () => void } | null = null
  scope.watch(
    radio.state,
    (s) => s.started,
    (started) => {
      section.toggleAttribute('data-started', started)
      if (started && !startedParts) {
        const transport = createTransport(radio)
        const like = createLikeButton(radio, likes)
        const progress = createProgress(radio)
        section.insertBefore(transport.element, tools)
        tools.insertBefore(like.element, volume.element)
        section.insertBefore(progress.element, announcer)
        startedParts = {
          dispose: () => {
            transport.dispose()
            transport.element.remove()
            like.dispose()
            like.element.remove()
            progress.dispose()
            progress.element.remove()
          },
        }
      } else if (!started && startedParts) {
        startedParts.dispose()
        startedParts = null
      }
    },
  )

  scope.add(() => {
    startedParts?.dispose()
    startedParts = null
  })

  return { element: section, dispose: scope.dispose }
}
