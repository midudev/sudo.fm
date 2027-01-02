import { describe, expect, it } from 'bun:test'
import { BREAK_SCENES, PERIOD_SCENES, periodForHour, sceneForBreak, sceneForHour } from './timeScene.ts'

describe('timeScene', () => {
  it('classifies local hours into four periods', () => {
    expect(periodForHour(7)).toBe('morning')
    expect(periodForHour(14)).toBe('afternoon')
    expect(periodForHour(19)).toBe('dusk')
    expect(periodForHour(23)).toBe('night')
    expect(periodForHour(3)).toBe('night')
  })

  it('keeps the current scene if it already belongs to the active period', () => {
    expect(sceneForHour(8, 'bakery', 3)).toBe('bakery')
    expect(PERIOD_SCENES.morning).toContain(sceneForHour(8, 'neon', 2))
  })

  it('picks a cozy break scene different from the current one', () => {
    const picked = sceneForBreak('ramen', 0)
    expect(picked).not.toBe('ramen')
    expect(BREAK_SCENES).toContain(picked)
  })
})
