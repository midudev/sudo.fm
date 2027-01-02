import {
  completePomodoroPhase,
  createInitialPomodoro,
  selectPomodoroPreset,
  type PomodoroPhase,
  type PomodoroState,
} from '../../shared/pomodoro.ts'
import type { RoomTimerState } from '../../shared/room.ts'
import { local } from '../lib/storage.ts'
import { createStore, type Store } from '../lib/store.ts'

export type FocusTimerSnapshot = PomodoroState

export interface FocusCompleteEvent {
  completedFocus: boolean
  nextPhase: PomodoroPhase
  pauseOnEnd: boolean
}

export interface FocusTimerController {
  state: Store<FocusTimerSnapshot>
  select: (minutes: number) => void
  toggle: () => void
  reset: () => void
  setAutoCycle: (enabled: boolean) => void
  setPauseOnEnd: (enabled: boolean) => void
  toRoomTimer: () => RoomTimerState
  applyRoomTimer: (remote: RoomTimerState) => void
  dispose: () => void
}

const AUTO_CYCLE_KEY = 'focusAutoCycle'
const PAUSE_ON_END_KEY = 'focusPauseOnEnd'

/** Countdown based on the clock, so throttled background tabs stay on time. */
export const createFocusTimer = (
  onComplete: (event: FocusCompleteEvent) => void,
  onUserChange?: (timer: RoomTimerState) => void,
): FocusTimerController => {
  const initial = createInitialPomodoro(25)
  const storedAuto = local.get<boolean>(AUTO_CYCLE_KEY)
  const storedPause = local.get<boolean>(PAUSE_ON_END_KEY)

  const state = createStore<FocusTimerSnapshot>({
    ...initial,
    autoCycle: typeof storedAuto === 'boolean' ? storedAuto : initial.autoCycle,
    pauseOnEnd: typeof storedPause === 'boolean' ? storedPause : initial.pauseOnEnd,
  })

  let endsAt: number | null = null
  let intervalId: number | undefined

  const stopTicking = () => {
    if (intervalId !== undefined) {
      window.clearInterval(intervalId)
      intervalId = undefined
    }
  }

  const toRoomTimer = (): RoomTimerState => {
    const snap = state.get()
    return {
      phase: snap.phase,
      minutes: snap.minutes,
      running: snap.running,
      endsAt: snap.running ? endsAt : null,
      remaining: snap.remaining,
    }
  }

  const emitChange = () => onUserChange?.(toRoomTimer())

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
      const current = state.get()
      const { next, completedFocus, autoStarted } = completePomodoroPhase(current)
      state.set(next)
      if (autoStarted) {
        endsAt = Date.now() + next.remaining * 1000
        startTicking()
      }
      onComplete({
        completedFocus,
        nextPhase: next.phase,
        pauseOnEnd: completedFocus && current.pauseOnEnd,
      })
    }, 500)
  }

  const select = (nextMinutes: number) => {
    endsAt = null
    stopTicking()
    state.set(selectPomodoroPreset(state.get(), nextMinutes))
    emitChange()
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
    emitChange()
  }

  const reset = () => select(state.get().minutes)

  const setAutoCycle = (enabled: boolean) => {
    local.set(AUTO_CYCLE_KEY, enabled)
    state.set({ autoCycle: enabled })
  }

  const setPauseOnEnd = (enabled: boolean) => {
    local.set(PAUSE_ON_END_KEY, enabled)
    state.set({ pauseOnEnd: enabled })
  }

  const applyRoomTimer = (remote: RoomTimerState) => {
    stopTicking()
    if (remote.running && remote.endsAt !== null) {
      const left = Math.max(0, Math.ceil((remote.endsAt - Date.now()) / 1000))
      if (left > 0) {
        endsAt = remote.endsAt
        state.set({
          phase: remote.phase,
          minutes: remote.minutes,
          remaining: left,
          running: true,
        })
        startTicking()
        return
      }
    }
    endsAt = null
    state.set({
      phase: remote.phase,
      minutes: remote.minutes,
      remaining: remote.remaining,
      running: false,
    })
  }

  const dispose = () => {
    endsAt = null
    stopTicking()
  }

  return { state, select, toggle, reset, setAutoCycle, setPauseOnEnd, toRoomTimer, applyRoomTimer, dispose }
}
