import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { formatTag, formatTime, spokenTime } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import { supportsVolumeControl, type Radio } from '../player/radio.ts'
import { HeartIcon, HeartOutlineIcon, MutedIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, SpeakerIcon } from './icons.tsx'

interface Props {
  radio: Radio
  likes: Likes
}

export const Player = ({ radio, likes }: Props) => {
  const ready = useStore(radio.state, (s) => s.ready)
  const track = useStore(radio.state, (s) => s.track)
  const playing = useStore(radio.state, (s) => s.status === 'playing')

  return (
    <section className="player" aria-labelledby="now-playing">
      <p className="label" id="now-playing">
        <Equalizer on={playing} />
        <span>now playing</span>
      </p>

      <h1 className="title">
        {track ? track.title : <span className="tuning">{ready ? 'off air' : 'tuning in'}<span className="cursor" aria-hidden="true" /></span>}
      </h1>
      <p className="tags">
        {track ? (
          <>
            {[...track.genres, ...track.moods].map(formatTag).join(' · ')}
            {track.bpm ? <span className="bpm"> · {track.bpm} bpm</span> : null}
          </>
        ) : (
          ' '
        )}
      </p>

      <Progress radio={radio} />
      <Controls radio={radio} likes={likes} />

      <div className="secondary">
        <Volume radio={radio} />
        <ShareButton radio={radio} />
      </div>

      <StatusLine radio={radio} />
      <Announcer radio={radio} />
    </section>
  )
}

const Equalizer = ({ on }: { on: boolean }) => (
  <span className="eq" data-on={on || undefined} aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </span>
)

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
    <div className="progress">
      <input
        className="range"
        type="range"
        min={0}
        max={max}
        step={1}
        value={Math.min(value, max)}
        disabled={!hasTrack}
        aria-label="Seek"
        aria-valuetext={`${spokenTime(value)} of ${spokenTime(duration)}`}
        style={{ '--fill': fill } as CSSProperties}
        onChange={onChange}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <div className="times" aria-hidden="true">
        <span>{formatTime(value)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}

const Controls = ({ radio, likes }: Props) => {
  const track = useStore(radio.state, (s) => s.track)
  const status = useStore(radio.state, (s) => s.status)
  const liked = useStore(likes.store, (s) => (track ? s.liked[track.id] === true : false))
  const count = useStore(likes.store, (s) => (track ? (s.counts[track.id] ?? 0) : 0))
  const disabled = !track
  const busy = status === 'loading'
  const showPause = status !== 'paused'

  return (
    <div className="controls">
      <button type="button" className="ctrl" onClick={radio.previous} disabled={disabled} aria-label="Previous track" aria-keyshortcuts="ArrowLeft">
        <PrevIcon />
      </button>
      <button
        type="button"
        className="ctrl play"
        onClick={radio.toggle}
        disabled={disabled}
        aria-label={showPause ? 'Pause' : 'Play'}
        aria-keyshortcuts="Space"
        aria-busy={busy || undefined}
        data-busy={busy || undefined}
      >
        {showPause ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button type="button" className="ctrl" onClick={radio.next} disabled={disabled} aria-label="Next track" aria-keyshortcuts="ArrowRight">
        <NextIcon />
      </button>
      <button
        type="button"
        className="ctrl like"
        disabled={disabled}
        aria-pressed={liked}
        aria-label={track ? `Like ${track.title}, ${count} ${count === 1 ? 'like' : 'likes'}` : 'Like'}
        aria-keyshortcuts="L"
        onClick={() => track && likes.toggle(track.id, () => radio.notify('could not save your like — try again'))}
      >
        {liked ? <HeartIcon /> : <HeartOutlineIcon />}
        <span className="count" aria-hidden="true">{count}</span>
      </button>
    </div>
  )
}

const canSetVolume = supportsVolumeControl()

const Volume = ({ radio }: { radio: Radio }) => {
  const volume = useStore(radio.state, (s) => s.volume)
  const muted = useStore(radio.state, (s) => s.muted)
  const level = muted ? 0 : Math.round(volume * 100)

  return (
    <div className="volume">
      <button type="button" className="ctrl small" onClick={radio.toggleMute} aria-pressed={muted} aria-label="Mute" aria-keyshortcuts="M">
        {muted || level === 0 ? <MutedIcon /> : <SpeakerIcon />}
      </button>
      {canSetVolume ? (
        <input
          className="range volume-range"
          type="range"
          min={0}
          max={100}
          step={5}
          value={level}
          aria-label="Volume"
          aria-valuetext={muted ? 'muted' : `${level}%`}
          style={{ '--fill': `${level}%` } as CSSProperties}
          onChange={(event) => radio.setVolume(Number(event.target.value) / 100)}
        />
      ) : null}
      <span className="volume-value" aria-hidden="true">{muted ? 'mute' : level}</span>
    </div>
  )
}

const ShareButton = ({ radio }: { radio: Radio }) => {
  const track = useStore(radio.state, (s) => s.track)
  if (!track) return null

  const share = async () => {
    const url = radio.shareUrl(track.id)
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${track.title} · ship.fm`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      radio.notify('link copied')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      radio.notify(url, 8000)
    }
  }

  return (
    <button type="button" className="text-button" onClick={share} aria-label={`Share a link to ${track.title}`}>
      share ↗
    </button>
  )
}

const StatusLine = ({ radio }: { radio: Radio }) => {
  const notice = useStore(radio.state, (s) => s.notice)
  const buffering = useStore(radio.state, (s) => s.buffering && s.status !== 'paused')
  const started = useStore(radio.state, (s) => s.started)
  const hasTrack = useStore(radio.state, (s) => s.track !== null)
  const text = notice ?? (buffering ? 'buffering…' : !started && hasTrack ? 'press play to tune in' : '')

  return (
    <p className="status" role="status">
      {text}
    </p>
  )
}

/** Announces track changes to screen readers once the listener is listening. */
const Announcer = ({ radio }: { radio: Radio }) => {
  const [message, setMessage] = useState('')
  useEffect(
    () =>
      radio.on('trackchange', ({ track, reason }) => {
        if (reason !== 'init' && reason !== 'restore' && reason !== 'share') setMessage(`Now playing: ${track.title}`)
      }),
    [radio],
  )
  return (
    <p className="sr-only" aria-live="polite">
      {message}
    </p>
  )
}
