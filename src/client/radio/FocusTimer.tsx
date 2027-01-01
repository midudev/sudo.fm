import { formatTime } from '../lib/format.ts'
import type { FocusTimerState } from './useFocusTimer.ts'

const PRESETS = [25, 50, 5] as const

export const FocusTimer = ({ timer }: { timer: FocusTimerState }) => {
  const untouched = timer.remaining === timer.minutes * 60

  return (
    <div className="focus">
      <p className="focus-time" role="timer">
        {formatTime(timer.remaining)}
      </p>
      <div className="choices" role="group" aria-label="Duración">
        {PRESETS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            className="choice"
            aria-pressed={timer.minutes === minutes}
            onClick={() => timer.select(minutes)}
          >
            {minutes} min
          </button>
        ))}
      </div>
      <div className="focus-actions">
        <button type="button" className="solid-btn" onClick={timer.toggle}>
          {timer.running ? 'Pausar' : untouched ? 'Empezar' : 'Seguir'}
        </button>
        {untouched ? null : (
          <button type="button" className="text-btn" onClick={timer.reset}>
            Reiniciar
          </button>
        )}
      </div>
      <p className="panel-note">Una campana te avisa al terminar. La música sigue sonando.</p>
    </div>
  )
}
