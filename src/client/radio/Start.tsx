import { useStore } from '../lib/store.ts'
import type { Radio } from '../player/radio.ts'
import { PlayIcon } from './icons.tsx'

/** Browsers stay silent until somebody asks for sound, so the first screen asks for that one gesture. */
export const Start = ({ radio }: { radio: Radio }) => {
  const disabled = useStore(radio.state, (s) => s.track === null)
  const notice = useStore(radio.state, (s) => s.notice)

  return (
    <button
      type="button"
      className="start"
      onClick={radio.play}
      disabled={disabled}
      aria-keyshortcuts="Space"
    >
      <span className="start-call">
        <span className="start-title">
          <PlayIcon />
          Escuchar
        </span>
        <span className="start-hint">
          {notice ?? (
            <>
              <span className="start-keys">
                Haz clic o pulsa <kbd className="key">espacio</kbd>
              </span>
              <span className="start-touch">Toca la pantalla</span>
            </>
          )}
        </span>
      </span>
    </button>
  )
}
