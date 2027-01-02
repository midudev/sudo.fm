/**
 * Pure Pomodoro state machine shared by the focus timer UI and Focus Rooms.
 */

export type PomodoroPhase = 'focus' | 'break'

export interface PomodoroState {
  phase: PomodoroPhase
  /** Duration of a focus session in minutes (25, 50, or 5 for quick break). */
  focusMinutes: number
  /** Duration of the active countdown in minutes. */
  minutes: number
  /** Whole seconds left in the current phase. */
  remaining: number
  running: boolean
  /** Automatically transition focus ↔ break when a timer completes. */
  autoCycle: boolean
  /** Pause music when a focus session finishes. */
  pauseOnEnd: boolean
  /** Completed focus sessions in this browser session. */
  completedSessions: number
}

export const FOCUS_PRESETS = [25, 50, 5] as const

/** Recommended break length for a given focus duration. */
export const breakMinutesFor = (focusMinutes: number): number => (focusMinutes >= 50 ? 10 : 5)

export const createInitialPomodoro = (minutes = 25): PomodoroState => ({
  phase: minutes === 5 ? 'break' : 'focus',
  focusMinutes: minutes === 5 ? 25 : minutes,
  minutes,
  remaining: minutes * 60,
  running: false,
  autoCycle: true,
  pauseOnEnd: false,
  completedSessions: 0,
})

/** Advances state when the active countdown reaches zero. */
export const completePomodoroPhase = (prev: PomodoroState): { next: PomodoroState; completedFocus: boolean; autoStarted: boolean } => {
  const completedFocus = prev.phase === 'focus'
  const completedSessions = completedFocus ? prev.completedSessions + 1 : prev.completedSessions

  if (!prev.autoCycle) {
    return {
      completedFocus,
      autoStarted: false,
      next: {
        ...prev,
        running: false,
        remaining: prev.minutes * 60,
        completedSessions,
      },
    }
  }

  const nextPhase: PomodoroPhase = prev.phase === 'focus' ? 'break' : 'focus'
  const nextMinutes = nextPhase === 'break' ? breakMinutesFor(prev.focusMinutes) : prev.focusMinutes

  return {
    completedFocus,
    autoStarted: true,
    next: {
      ...prev,
      phase: nextPhase,
      minutes: nextMinutes,
      remaining: nextMinutes * 60,
      running: true,
      completedSessions,
    },
  }
}

export const selectPomodoroPreset = (prev: PomodoroState, minutes: number): PomodoroState => ({
  ...prev,
  phase: minutes === 5 ? 'break' : 'focus',
  focusMinutes: minutes === 5 ? prev.focusMinutes : minutes,
  minutes,
  remaining: minutes * 60,
  running: false,
})
