import { FOCUS_PRESETS } from '../../shared/pomodoro.ts'
import { createScope, el } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'
import type { FocusTimerController } from './FocusTimer.ts'
import type { RoomClient } from './roomClient.ts'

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
