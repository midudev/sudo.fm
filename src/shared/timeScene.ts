/**
 * Time-of-day and Pomodoro-break scene selection.
 * Pure logic so both the UI and unit tests share the exact same schedule.
 */
import type { SceneId } from './scenes.ts'

export type DayPeriod = 'morning' | 'afternoon' | 'dusk' | 'night'

export const PERIOD_SCENES: Readonly<Record<DayPeriod, readonly SceneId[]>> = {
  morning: ['greenhouse', 'bakery', 'train', 'balloons', 'tulips', 'lisbon'],
  afternoon: ['cafe', 'records', 'classroom', 'beach', 'sakura', 'jungle', 'penguins'],
  dusk: ['terrace', 'cowork', 'airport', 'venice', 'savanna', 'road', 'office'],
  night: ['study', 'kitten', 'ramen', 'library', 'neon', 'observatory', 'booth', 'aurora', 'campfire', 'moon', 'servers'],
}

/** Cozy, low-pressure scenes to switch into during a Pomodoro break. */
export const BREAK_SCENES: readonly SceneId[] = ['ramen', 'onsen', 'cafe', 'hearth', 'bakery', 'kitten', 'aquarium']

/** Classifies a local hour (0..23) into a visual time-of-day period. */
export const periodForHour = (hour: number): DayPeriod => {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  if (h >= 6 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 21) return 'dusk'
  return 'night'
}

/** Picks a scene for the given local hour, keeping `current` if it already matches the period. */
export const sceneForHour = (hour: number, current?: SceneId, seed = 0): SceneId => {
  const pool = PERIOD_SCENES[periodForHour(hour)]
  if (current && pool.includes(current)) return current
  const index = Math.abs(Math.floor(seed)) % pool.length
  return pool[index]!
}

/** Picks a cozy scene for a Pomodoro break, avoiding `current` when possible. */
export const sceneForBreak = (current?: SceneId, seed = 0): SceneId => {
  const pool = BREAK_SCENES.filter((id) => id !== current)
  const candidates = pool.length > 0 ? pool : BREAK_SCENES
  return candidates[Math.abs(Math.floor(seed)) % candidates.length]!
}
