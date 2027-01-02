import { describe, expect, test } from 'bun:test'
import { pickNextVisitScene, recordManualScene } from './sceneBag.ts'
import { RAIN_CHANCE } from './sceneIds.ts'
import { nextScene, rollRain, SCENE_IDS, SCENES, soundsFor, type SceneId } from './scenes.ts'

const seededRng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('scenes', () => {
  test('visit rotation visits all scenarios once per cycle and never repeats back-to-back', () => {
    const rng = seededRng(2027)
    let state: unknown = null
    const seenCycle1 = new Set<SceneId>()
    let prev: SceneId | null = null

    for (let i = 0; i < SCENES.length * 4; i++) {
      const res = pickNextVisitScene(SCENE_IDS, state, rng)
      if (prev !== null) {
        expect(res.scene).not.toBe(prev)
      }
      if (i < SCENES.length) seenCycle1.add(res.scene)
      prev = res.scene
      state = res.state
    }

    expect(seenCycle1.size).toBe(SCENES.length)
  })

  test('recovers cleanly from legacy or corrupted saved state', () => {
    const rng = seededRng(7)
    const res = pickNextVisitScene(SCENE_IDS, { last: 'dawn', queue: ['sunset', 'cafe', 'cafe', 'bogus'] }, rng)
    expect(res.scene).toBe('cafe')
    expect(res.state.queue).toEqual([])
  })

  test('manual selection prevents the next visit from repeating the manually selected scene', () => {
    const rng = seededRng(99)
    const initial = pickNextVisitScene(SCENE_IDS, null, rng)
    const manualTarget = initial.state.queue[0] ?? nextScene(initial.scene)
    const afterManual = recordManualScene(SCENE_IDS, initial.state, manualTarget)
    const nextVisit = pickNextVisitScene(SCENE_IDS, afterManual, rng)
    expect(nextVisit.scene).not.toBe(manualTarget)
  })

  test('nextScene cycles through every scenario and wraps around', () => {
    let cur = SCENES[0]!.id
    for (let i = 1; i <= SCENES.length; i++) {
      cur = nextScene(cur)
      expect(cur).toBe(SCENES[i % SCENES.length]!.id)
    }
  })

  test('rain comes and goes between visits, only where it suits the scene', () => {
    const rng = seededRng(5)
    const levels: number[] = []
    let last: number | undefined
    for (let i = 0; i < 400; i++) {
      last = rollRain('cafe', last, rng)
      levels.push(last)
    }
    const wet = levels.filter((level) => level > 0)
    expect(wet.length).toBeGreaterThan(120)
    expect(wet.length).toBeLessThan(280)
    expect(Math.min(...wet)).toBeGreaterThanOrEqual(0.3)
    expect(Math.max(...wet)).toBeLessThanOrEqual(1)
    // It changes more often than it stays the same
    const changes = levels.filter((level, i) => i > 0 && level > 0 !== levels[i - 1]! > 0).length
    expect(changes).toBeGreaterThan(240)
    for (let i = 0; i < 50; i++) expect(rollRain('moon', undefined, rng)).toBe(0)
  })

  test('the sounds of a scene match its weather', () => {
    expect(soundsFor('cafe', 0).rain).toBeUndefined()
    expect(soundsFor('cafe', 0).cafe).toBeGreaterThan(0)
    expect(soundsFor('cafe', 1).rain).toBe(0.5)
    expect(soundsFor('cafe', 1).rain!).toBeGreaterThan(soundsFor('cafe', 0.3).rain!)
  })

  test('sceneIds and rain chances stay in sync with SCENES', () => {
    expect([...SCENE_IDS]).toEqual(SCENES.map((s) => s.id))
    for (const scene of SCENES) {
      expect(RAIN_CHANCE[scene.id]).toBe(scene.rainChance)
    }
  })
})
