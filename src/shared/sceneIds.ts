/**
 * Lightweight scene identifiers and rain probabilities, kept separate from
 * `scenes.ts` so the initial scene boot path does not bundle bilingual names,
 * subtitles and sound presets for all scenes before the first frame paints.
 */
export const SCENE_IDS = [
  'study',
  'kitten',
  'cafe',
  'cowork',
  'storm',
  'cabin',
  'train',
  'terrace',
  'desk',
  'hearth',
  'campfire',
  'beach',
  'sakura',
  'aurora',
  'ocean',
  'balloons',
  'moon',
  'desert',
  'ramen',
  'onsen',
  'road',
  'metro',
  'library',
  'ship',
  'airport',
  'office',
  'booth',
  'aquarium',
  'neon',
  'jungle',
  'servers',
  'arcade',
  'records',
  'cinema',
  'greenhouse',
  'observatory',
  'bakery',
  'clocks',
  'wizard',
  'classroom',
  'venice',
  'tulips',
  'lisbon',
  'sailboat',
  'savanna',
  'penguins',
] as const

export type SceneId = (typeof SCENE_IDS)[number]

/** How often it rains when this scene shows up. Missing scenes have their own weather. */
export const RAIN_CHANCE: Readonly<Partial<Record<SceneId, number>>> = {
  study: 0.45,
  kitten: 0.3,
  cafe: 0.6,
  cowork: 0.4,
  train: 0.35,
  terrace: 0.3,
  desk: 0.45,
  hearth: 0.35,
  sakura: 0.25,
  ramen: 0.5,
  metro: 0.4,
  library: 0.4,
  airport: 0.3,
  office: 0.3,
  booth: 0.4,
  neon: 0.55,
  jungle: 0.35,
  records: 0.35,
  greenhouse: 0.5,
  bakery: 0.35,
  classroom: 0.3,
  venice: 0.35,
  tulips: 0.2,
  lisbon: 0.2,
}

/**
 * Rain for one visit to a scene: 0 is dry, and up to 1 it goes from a drizzle
 * to a downpour. `last` is how it was the previous time, which makes the other
 * weather more likely.
 */
export const rollRain = (id: SceneId, last?: number, random: () => number = Math.random): number => {
  const usual = RAIN_CHANCE[id] ?? 0
  if (usual === 0) return 0
  const chance = last === undefined ? usual : last > 0 ? usual * 0.35 : 1 - (1 - usual) * 0.5
  return random() < chance ? 0.3 + random() * 0.7 : 0
}

export const nextScene = (current: SceneId): SceneId => {
  const idx = SCENE_IDS.indexOf(current)
  return SCENE_IDS[(idx + 1) % SCENE_IDS.length]!
}
