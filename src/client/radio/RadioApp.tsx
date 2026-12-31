import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'
import { LogoMark } from './icons.tsx'
import { Player } from './Player.tsx'
import { useShortcuts } from './useShortcuts.ts'

interface Props {
  radio: Radio
  likes: Likes
}

export const RadioApp = ({ radio, likes }: Props) => {
  useShortcuts(radio, likes)
  const empty = radio.tracks.length === 0

  return (
    <div className="shell">
      <header className="top">
        <a className="logo" href="/" aria-label="ship.fm home">
          <LogoMark />
          ship.fm
        </a>
        <div className="top-meta">
          <OnAir radio={radio} />
          <Clock />
        </div>
      </header>

      <main className="stage">{empty ? <OffAir /> : <Player radio={radio} likes={likes} />}</main>

      <footer className="bottom">
        {empty ? null : (
          <ul className="keys" aria-label="Keyboard shortcuts">
            <li><kbd>space</kbd> play/pause</li>
            <li><kbd>←</kbd><kbd>→</kbd> skip</li>
            <li><kbd>L</kbd> like</li>
            <li><kbd>M</kbd> mute</li>
          </ul>
        )}
        <div className="about">
          <span>instrumental radio for deep work · no vocals · no ads</span>
          <details className="privacy">
            <summary>privacy</summary>
            <p>
              No cookies, no third-party trackers, no IP or fingerprint stored. We count anonymous listening events (which track,
              seconds actually played, skips, completions) tied to a random id that lives only in this tab. Likes use a random id kept
              in your browser, which our server hashes before storing.
            </p>
          </details>
        </div>
      </footer>
    </div>
  )
}

const OnAir = ({ radio }: { radio: Radio }) => {
  const playing = useStore(radio.state, (s) => s.status === 'playing')
  return (
    <span className="on-air" data-on={playing || undefined}>
      <span className="dot" aria-hidden="true" />
      {playing ? 'on air' : 'standby'}
    </span>
  )
}

const timeNow = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** Local time, because this is a radio for late hours. */
const Clock = () => {
  const [time, setTime] = useState(timeNow)
  useEffect(() => {
    const id = setInterval(() => setTime(timeNow()), 15_000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="clock" aria-hidden="true">
      {time}
    </span>
  )
}

const OffAir = () => (
  <section className="off-air" aria-labelledby="off-air-title">
    <p className="label">signal</p>
    <h1 className="title" id="off-air-title">
      off air<span className="cursor" aria-hidden="true" />
    </h1>
    <p className="off-air-text">The first records are still being pressed. The station starts broadcasting as soon as they are approved.</p>
    {import.meta.env.DEV ? (
      <pre className="dev-hint">
        {`pnpm add-track ./song.mp3
pnpm approve-track <id>`}
      </pre>
    ) : null}
  </section>
)
