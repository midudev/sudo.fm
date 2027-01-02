import { describe, expect, it } from 'bun:test'
import { breakMinutesFor, completePomodoroPhase, createInitialPomodoro, selectPomodoroPreset } from './pomodoro.ts'

describe('pomodoro', () => {
  it('maps focus duration to recommended break duration', () => {
    expect(breakMinutesFor(25)).toBe(5)
    expect(breakMinutesFor(50)).toBe(10)
  })

  it('cycles from focus to break and counts completed sessions when autoCycle is on', () => {
    const initial = createInitialPomodoro(25)
    const res1 = completePomodoroPhase({ ...initial, running: true })
    expect(res1.completedFocus).toBe(true)
    expect(res1.autoStarted).toBe(true)
    expect(res1.next.phase).toBe('break')
    expect(res1.next.minutes).toBe(5)
    expect(res1.next.completedSessions).toBe(1)
    expect(res1.next.running).toBe(true)

    const res2 = completePomodoroPhase(res1.next)
    expect(res2.completedFocus).toBe(false)
    expect(res2.next.phase).toBe('focus')
    expect(res2.next.minutes).toBe(25)
    expect(res2.next.completedSessions).toBe(1)
  })

  it('stops and resets when autoCycle is off', () => {
    const initial = { ...createInitialPomodoro(50), autoCycle: false, running: true }
    const res = completePomodoroPhase(initial)
    expect(res.autoStarted).toBe(false)
    expect(res.next.running).toBe(false)
    expect(res.next.minutes).toBe(50)
    expect(res.next.completedSessions).toBe(1)
  })

  it('preserves focusMinutes when selecting the 5-minute break preset', () => {
    const fifty = selectPomodoroPreset(createInitialPomodoro(25), 50)
    const brk = selectPomodoroPreset(fifty, 5)
    expect(brk.phase).toBe('break')
    expect(brk.focusMinutes).toBe(50)
    expect(brk.remaining).toBe(300)
  })
})
