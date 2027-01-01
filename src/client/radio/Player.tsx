import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react'
import { formatTime, spokenTime } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import { supportsVolumeControl, type Radio } from '../player/radio.ts'
import {
  HeartIcon,
  HeartOutlineIcon,
  MutedIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  SpeakerIcon,
} from './icons.tsx'

interface Props {
  radio: Radio
  likes: Likes
  /** Buttons for everything that is not playback. */
  children: ReactNode
}

/** One row: what is playing, how to move through it, and the tools at hand. */
export const Player = ({ radio, likes, children }: Props) => {
  const ready = useStore(radio.state, (s) => s.ready)
  const started = useStore(radio.state, (s) => s.started)
  const track = useStore(radio.state, (s) => s.track)
  const notice = useStore(radio.state, (s) => s.notice)
  const buffering = useStore(radio.state, (s) => s.buffering && s.status !== 'paused')
  const artist = track?.artist ?? 'sudo.fm'

  return (
    <section className="dock" aria-label="Reproductor" data-started={started || undefined}>
      <div className="now">
        <h2 className="now-title">{track?.title ?? (ready ? 'Fuera del aire' : 'Sintonizando…')}</h2>
        <p className="now-sub" role="status">
          {notice ?? (buffering ? 'Cargando…' : artist)}
        </p>
      </div>

      {started ? <Transport radio={radio} /> : null}

      <div className="tools">
        {started ? <Like radio={radio} likes={likes} /> : null}
        <Volume radio={radio} />
        {children}
      </div>

      {started ? <Progress radio={radio} /> : null}
      <Announcer radio={radio} />
    </section>
  )
}

const Transport = ({ radio }: { radio: Radio }) => {
  const disabled = useStore(radio.state, (s) => s.track === null)
  const status = useStore(radio.state, (s) => s.status)
  const showPause = status !== 'paused'

  return (
    <div className="transport">
      <button
        type="button"
        className="icon-btn"
        onClick={radio.previous}
        disabled={disabled}
        aria-label="Pista anterior"
        aria-keyshortcuts="ArrowLeft"
        title="Anterior (←)"
      >
        <PrevIcon />
      </button>
      <button
        type="button"
        className="icon-btn play-btn"
        onClick={radio.toggle}
        disabled={disabled}
        aria-label={showPause ? 'Pausar' : 'Reproducir'}
        aria-keyshortcuts="Space"
        aria-busy={status === 'loading' || undefined}
        title={showPause ? 'Pausar (espacio)' : 'Reproducir (espacio)'}
      >
        {showPause ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={radio.next}
        disabled={disabled}
        aria-label="Pista siguiente"
        aria-keyshortcuts="ArrowRight"
        title="Siguiente (→)"
      >
        <NextIcon />
      </button>
    </div>
  )
}

const Like = ({ radio, likes }: { radio: Radio; likes: Likes }) => {
  const track = useStore(radio.state, (s) => s.track)
  const liked = useStore(likes.store, (s) => (track ? s.liked[track.id] === true : false))

  return (
    <button
      type="button"
      className="icon-btn"
      disabled={!track}
      aria-pressed={liked}
      aria-label={track ? `Favorita: ${track.title}` : 'Favorita'}
      aria-keyshortcuts="L"
      title={liked ? 'Quitar de favoritas (L)' : 'Guardar en favoritas (L)'}
      onClick={() => track && likes.toggle(track.id)}
    >
      {liked ? <HeartIcon /> : <HeartOutlineIcon />}
    </button>
  )
}

const canSetVolume = supportsVolumeControl()

const Volume = ({ radio }: { radio: Radio }) => {
  const volume = useStore(radio.state, (s) => s.volume)
  const muted = useStore(radio.state, (s) => s.muted)
  const level = muted ? 0 : Math.round(volume * 100)

  return (
    <div className="volume">
      <button
        type="button"
        className="icon-btn"
        onClick={radio.toggleMute}
        aria-label={level === 0 ? 'Activar sonido' : 'Silenciar'}
        aria-keyshortcuts="M"
        title={level === 0 ? 'Activar sonido (M)' : 'Silenciar (M)'}
      >
        {level === 0 ? <MutedIcon /> : <SpeakerIcon />}
      </button>
      {canSetVolume ? (
        <input
          className="range"
          type="range"
          min={0}
          max={100}
          step={5}
          value={level}
          aria-label="Volumen"
          aria-valuetext={level === 0 ? 'silenciado' : `${level}%`}
          aria-keyshortcuts="ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown"
          title="Volumen (↑ ↓, mayús + ↓ al mínimo, mayús + ↑ lo recupera)"
          style={{ '--fill': `${level}%` } as CSSProperties}
          onChange={(event) => radio.setVolume(Number(event.target.value) / 100)}
        />
      ) : null}
    </div>
  )
}

/** The only component that re-renders on every timeupdate. */
const Progress = ({ radio }: { radio: Radio }) => {
  const position = useStore(radio.time, (t) => t.position)
  const duration = useStore(radio.time, (t) => t.duration)
  const hasTrack = useStore(radio.state, (s) => s.track !== null)
  const [scrub, setScrub] = useState<number | null>(null)
  const scrubRef = useRef<number | null>(null)

  const value = scrub ?? position
  const max = duration > 0 ? duration : 1
  const fill = `${Math.min(100, (value / max) * 100)}%`

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    scrubRef.current = Number(event.target.value)
    setScrub(scrubRef.current)
  }
  const commit = () => {
    if (scrubRef.current === null) return
    radio.seek(scrubRef.current)
    scrubRef.current = null
    setScrub(null)
  }

  return (
    <div className="progress" style={{ '--fill': fill } as CSSProperties}>
      <input
        className="range"
        type="range"
        min={0}
        max={max}
        step={1}
        value={Math.min(value, max)}
        disabled={!hasTrack}
        aria-label="Posición de la pista"
        aria-valuetext={`${spokenTime(value)} de ${spokenTime(duration)}`}
        onChange={onChange}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="progress-time" aria-hidden="true">
        {formatTime(value)} / {formatTime(duration)}
      </span>
    </div>
  )
}

const Announcer = ({ radio }: { radio: Radio }) => {
  const [message, setMessage] = useState('')
  useEffect(
    () =>
      radio.on('trackchange', ({ track, reason }) => {
        if (reason !== 'init' && reason !== 'restore' && reason !== 'share') {
          setMessage(`Sonando ahora: ${track.title}${track.artist ? ` de ${track.artist}` : ''}`)
        }
      }),
    [radio],
  )
  return (
    <p className="sr-only" aria-live="polite">
      {message}
    </p>
  )
}
