import type { CSSProperties } from 'react'
import { AMBIENCE_CHANNELS } from '../../shared/ambience.ts'
import { useStore } from '../lib/store.ts'
import type { Ambience } from '../player/ambience.ts'

interface Props {
  ambience: Ambience
  /** Every scene brings its own sounds. */
  followScene: boolean
  onFollowScene: (follow: boolean) => void
}

/** Rain, a café, a fireplace… on top of the music. */
export const SoundMixer = ({ ambience, followScene, onFollowScene }: Props) => {
  const levels = useStore(ambience.state, (s) => s)
  const playing = AMBIENCE_CHANNELS.some(({ key }) => levels[key] > 0)

  return (
    <>
      <div className="mixer" role="group" aria-label="Efectos de sonido">
        {AMBIENCE_CHANNELS.map(({ key, label, shortcut }) => (
          <Level
            key={key}
            label={label}
            value={levels[key]}
            loading={levels.loading[key] === true}
            shortcut={shortcut}
            onToggle={() => ambience.toggle(key)}
            onChange={(value) => ambience.setLevel(key, value)}
          />
        ))}
      </div>
      <div className="panel-actions">
        <label className="check">
          <input type="checkbox" checked={followScene} onChange={(event) => onFollowScene(event.target.checked)} />
          Poner los de cada escena
        </label>
        {playing && !followScene ? (
          <button type="button" className="text-btn" onClick={ambience.muteAll}>
            Quitar
          </button>
        ) : null}
      </div>
    </>
  )
}

interface LevelProps {
  label: string
  value: number
  loading: boolean
  shortcut?: string
  onToggle: () => void
  onChange: (value: number) => void
}

const Level = ({
  label,
  value,
  loading,
  shortcut,
  onToggle,
  onChange,
}: LevelProps) => {
  const percent = Math.round(value * 100)
  const on = percent > 0
  return (
    <div className="level">
      <button
        type="button"
        className="level-name"
        aria-pressed={on}
        aria-keyshortcuts={shortcut}
        title={shortcut ? `Tecla ${shortcut}` : undefined}
        onClick={onToggle}
      >
        {loading ? `${label}…` : label}
      </button>
      <input
        className="range"
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-label={`Volumen de ${label}`}
        aria-valuetext={on ? `${percent}%` : 'apagado'}
        style={{ '--fill': `${percent}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
    </div>
  )
}
