/**
 * Shuffle bag of scenes, on its own so the script inside the HTML can use it
 * without the definitions of every scene (see src/client/boot.ts).
 */
import type { SceneId } from './sceneIds.ts'

/** Gradient stops of a scene for a wide window and for a tall one. */
export type SceneGlow = [wide: string, tall: string]

/** What the script inside the HTML knows about each scene (chunk indices into BOOT_CHUNKS). */
export interface BootScene {
  files: number[]
  glow: SceneGlow
}

/** What vite/site-plugin.ts loads from src/client/radio/scenes/glow.ts. */
export interface GlowModule {
  glows: [SceneId, SceneGlow][]
}

export interface SceneBagState {
  last: SceneId | null
  queue: SceneId[]
}

const shuffle = <T>(items: readonly T[], rng: () => number): T[] => {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy
}

const sanitizeState = (ids: readonly SceneId[], raw: unknown): SceneBagState => {
  if (!raw || typeof raw !== 'object') return { last: null, queue: [] }
  const obj = raw as { last?: unknown; queue?: unknown }
  const known = new Set<unknown>(ids)
  const isKnown = (value: unknown): value is SceneId => known.has(value)
  const queue = Array.isArray(obj.queue) ? [...new Set(obj.queue.filter(isKnown))] : []
  return { last: isKnown(obj.last) ? obj.last : null, queue }
}

/**
 * Picks the next scenario for a fresh visit using a shuffle bag.
 * Guarantees two consecutive visits never land on the exact same scenario
 * and cycles through every scenario before repeating.
 */
export const pickNextVisitScene = (
  ids: readonly SceneId[],
  saved: unknown,
  rng: () => number = Math.random,
): { scene: SceneId; state: SceneBagState } => {
  const prev = sanitizeState(ids, saved)
  let queue = prev.queue.filter((id) => id !== prev.last || prev.queue.length > 1)

  if (queue.length === 0) {
    queue = shuffle(ids, rng)
    // Never repeat the last visit's scenario immediately at a new cycle boundary.
    if (prev.last && queue.length > 1 && queue[0] === prev.last) {
      const swapIdx = 1 + Math.floor(rng() * (queue.length - 1))
      const tmp = queue[0]!
      queue[0] = queue[swapIdx]!
      queue[swapIdx] = tmp
    }
  } else if (prev.last && queue[0] === prev.last && queue.length > 1) {
    // Defensive guard if a manual switch left `last` at the front of the queue.
    const [first, second, ...rest] = queue
    queue = [second!, ...rest, first!]
  }

  const [scene, ...rest] = queue
  const picked = scene ?? ids[0]!
  return {
    scene: picked,
    state: {
      last: picked,
      queue: rest,
    },
  }
}

/**
 * Updates the persisted bag when the listener switches scenario manually,
 * so their next visit won't immediately repeat the scenario they just used.
 */
export const recordManualScene = (ids: readonly SceneId[], saved: unknown, scene: SceneId): SceneBagState => {
  const prev = sanitizeState(ids, saved)
  return {
    last: scene,
    queue: prev.queue.filter((id) => id !== scene),
  }
}

/** The channels that have a scene of their own. */
export const sceneForVibe = (vibe: string | null): SceneId | null => {
  switch (vibe) {
    case 'rain':
      return 'storm'
    case 'night':
      return 'study'
    case 'ambient':
      return 'greenhouse'
    default:
      return null
  }
}
