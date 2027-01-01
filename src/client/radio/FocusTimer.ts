import { createScope, el } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'
import { createStore, type Store } from '../lib/store.ts'

export interface FocusTimerSnapshot {
  minutes: number
  /** Seconds left. */
  remaining: number
  running: boolean
}

export interface FocusTimerController {
  state: Store<FocusTimerSnapshot>
  select: (minutes: number) => void
  toggle: () => void
  reset: () => void
  dispose: () => void
}

/** Countdown based on the clock, so throttled background tabs stay on time. */
export const createFocusTimer = (onComplete: () => void): FocusTimerController => {
  const state = createStore<FocusTimerSnapshot>({
    minutes: 25,
    remaining: 25 * 60,
    running: false,
  })
  let endsAt: number | null = null
  let intervalId: number | undefined

  const stopTicking = () => {
    if (intervalId !== undefined) {
      window.clearInterval(intervalId)
      intervalId = undefined
    }
  }

  const startTicking = () => {
    stopTicking()
    intervalId = window.setInterval(() => {
      if (endsAt === null) return
      const left = Math.ceil((endsAt - Date.now()) / 1000)
      if (left > 0) {
        state.set({ remaining: left })
        return
      }
      endsAt = null
      stopTicking()
      state.set({ running: false, remaining: state.get().minutes * 60 })
      onComplete()
    }, 500)
  }

  const select = (next: number) => {
    endsAt = null
    stopTicking()
    state.set({ minutes: next, remaining: next * 60, running: false })
  }

  const toggle = () => {
    if (endsAt !== null) {
      endsAt = null
      stopTicking()
      state.set({ running: false })
    } else {
      endsAt = Date.now() + state.get().remaining * 1000
      state.set({ running: true })
      startTicking()
    }
  }

  const reset = () => select(state.get().minutes)

  const dispose = () => {
    endsAt = null
    stopTicking()
  }

  return { state, select, toggle, reset, dispose }
}

const PRESETS = [25, 50, 5] as const

export const createFocusTimerView = (timer: FocusTimerController) => {
  const scope = createScope()

  const timeEl = el('p', { className: 'focus-time', role: 'timer' })
  const presetButtons = PRESETS.map((minutes) => ({
    minutes,
    button: el(
      'button',
      {
        type: 'button',
        className: 'choice',
        onClick: () => timer.select(minutes),
      },
      `${minutes} min`,
    ),
  }))

  const toggleButton = el('button', { type: 'button', className: 'solid-btn', onClick: timer.toggle })
  const resetButton = el('button', { type: 'button', className: 'text-btn', onClick: timer.reset }, t.restart)
  const actions = el('div', { className: 'focus-actions' }, toggleButton)

  const root = el(
    'div',
    { className: 'focus' },
    timeEl,
    el('div', { className: 'choices', role: 'group', 'aria-label': t.duration }, ...presetButtons.map((p) => p.button)),
    actions,
    el('p', { className: 'panel-note' }, t.timerNote),
  )

  scope.watch(
    timer.state,
    (s) => s,
    ({ minutes, remaining, running }) => {
      const untouched = remaining === minutes * 60
      timeEl.textContent = formatTime(remaining)
      for (const preset of presetButtons) {
        preset.button.setAttribute('aria-pressed', String(minutes === preset.minutes))
      }
      toggleButton.textContent = running ? t.pause : untouched ? t.start : t.resume
      if (untouched) {
        resetButton.remove()
      } else if (!resetButton.isConnected) {
        actions.appendChild(resetButton)
      }
    },
  )

  return { element: root, dispose: scope.dispose }
}
