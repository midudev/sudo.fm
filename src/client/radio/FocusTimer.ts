import {
  FOCUS_PRESETS,
  completePomodoroPhase,
  createInitialPomodoro,
  selectPomodoroPreset,
  type PomodoroPhase,
  type PomodoroState,
} from '../../shared/pomodoro.ts'
import type { RoomTimerState } from '../../shared/room.ts'
import { createScope, el } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'
import { local } from '../lib/storage.ts'
import { createStore, type Store } from '../lib/store.ts'
import type { RoomClient } from './roomClient.ts'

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

export interface FocusTimerViewOptions {
  timer: FocusTimerController
  room: RoomClient
  onCreateRoom: () => void
  onCopyRoomLink: () => void
  onLeaveRoom: () => void
}

export const createFocusTimerView = ({ timer, room, onCreateRoom, onCopyRoomLink, onLeaveRoom }: FocusTimerViewOptions) => {
  const scope = createScope()

  const phaseEl = el('p', { className: 'focus-phase' })
  const timeEl = el('p', { className: 'focus-time', role: 'timer' })
  const presetButtons = FOCUS_PRESETS.map((minutes) => ({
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

  const autoCycleInput = el('input', {
    type: 'checkbox',
    checked: timer.state.get().autoCycle,
    onChange: () => timer.setAutoCycle(autoCycleInput.checked),
  })
  const pauseOnEndInput = el('input', {
    type: 'checkbox',
    checked: timer.state.get().pauseOnEnd,
    onChange: () => timer.setPauseOnEnd(pauseOnEndInput.checked),
  })

  const options = el(
    'div',
    { className: 'focus-options' },
    el('label', { className: 'check' }, autoCycleInput, t.autoCycle),
    el('label', { className: 'check' }, pauseOnEndInput, t.pauseOnEnd),
  )

  const sessionsEl = el('p', { className: 'panel-note focus-sessions' })

  // ── Focus room block ──
  const roomStatusEl = el('p', { className: 'room-status' })
  const roomActionsEl = el('div', { className: 'focus-actions' })
  const createRoomBtn = el('button', { type: 'button', className: 'text-btn', onClick: onCreateRoom }, t.createRoom)
  const copyRoomBtn = el('button', { type: 'button', className: 'text-btn', onClick: onCopyRoomLink }, t.copyRoomLink)
  const leaveRoomBtn = el('button', { type: 'button', className: 'text-btn', onClick: onLeaveRoom }, t.leaveRoom)

  const roomSection = el(
    'div',
    { className: 'room-section' },
    el('h3', { className: 'room-heading' }, t.focusRoom),
    roomStatusEl,
    roomActionsEl,
  )

  const root = el(
    'div',
    { className: 'focus' },
    phaseEl,
    timeEl,
    el('div', { className: 'choices', role: 'group', 'aria-label': t.duration }, ...presetButtons.map((p) => p.button)),
    actions,
    options,
    sessionsEl,
    el('p', { className: 'panel-note' }, t.timerNote),
    roomSection,
  )

  scope.watch(
    timer.state,
    (s) => s,
    ({ phase, minutes, remaining, running, autoCycle, pauseOnEnd, completedSessions }) => {
      const untouched = remaining === minutes * 60 && !running
      phaseEl.textContent = phase === 'break' ? t.phaseBreak : t.phaseFocus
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
      autoCycleInput.checked = autoCycle
      pauseOnEndInput.checked = pauseOnEnd
      sessionsEl.textContent = completedSessions > 0 ? t.sessionsDone(completedSessions) : ''
      sessionsEl.style.display = completedSessions > 0 ? 'block' : 'none'
    },
  )

  scope.watch(
    room.state,
    (s) => s,
    ({ room: roomId, count }) => {
      if (roomId) {
        roomStatusEl.textContent = `${t.roomCodeLabel(roomId)} · ${t.roomMembers(Math.max(1, count))}`
        roomActionsEl.replaceChildren(copyRoomBtn, leaveRoomBtn)
      } else {
        roomStatusEl.textContent = t.focusRoomHint
        roomActionsEl.replaceChildren(createRoomBtn)
      }
    },
  )

  return { element: root, dispose: scope.dispose }
}
