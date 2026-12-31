/**
 * Suno batch mode. Suno has no API we can use, so generating stays manual and
 * everything around it is automated: the prompt presets from SUNO_WORKFLOW.md
 * as data, batch planning (one controlled variation per order), titles,
 * matching downloaded files back to their order and the automatic audio QA.
 * Pure: `scripts/suno.ts` wires it to the file system and ffmpeg.
 */
import { slugify } from './catalog.ts'

export interface PresetSwap {
  /** Exact phrase of the preset prompt that gets replaced. */
  from: string
  to: string
  /** New genres when the swap changes the lead instrument. */
  genres?: string[]
}

export interface SunoPreset {
  id: string
  prompt: string
  genres: string[]
  moods: string[]
  /** Appears in the prompt as `<bpm> BPM`. */
  bpm: number
  /** Alternative lead instruments or textures. An order applies at most one. */
  swaps: PresetSwap[]
}

/** One song to generate in Suno, and later the tracks imported from it. */
export interface SunoOrder {
  title: string
  preset: string
  /** What changed from the preset prompt: `original`, `bpm 82` or the swapped-in phrase. */
  variation: string
  prompt: string
  genres: string[]
  moods: string[]
  bpm: number
  createdAt: string
  /** Track ids added from this order. */
  imported: string[]
}

export const SUNO_EXCLUDE_STYLES =
  'vocals, singing, rap, spoken word, choir, humming, vocal chops, vocal samples, EDM, drop, dubstep, trap hi-hats, distorted, aggressive, metal, orchestral climax, fast tempo'

/** Keep in sync with SUNO_WORKFLOW.md (a test checks it). */
export const SUNO_PRESETS: readonly SunoPreset[] = [
  {
    id: 'midnight-rhodes',
    prompt:
      'Instrumental lo-fi jazz hip-hop for deep focus, warm Rhodes electric piano chords, mellow upright bass, dusty laid-back boom bap drums, subtle vinyl crackle, 78 BPM, relaxing repetitive groove, no vocals, no spoken words, no dramatic drops, background music for coding late at night.',
    genres: ['lofi', 'jazz-hop', 'rhodes'],
    moods: ['late-night', 'calm'],
    bpm: 78,
    swaps: [
      { from: 'warm Rhodes electric piano chords', to: 'warm Wurlitzer electric piano chords', genres: ['lofi', 'jazz-hop', 'wurlitzer'] },
      { from: 'warm Rhodes electric piano chords', to: 'soft vibraphone chords', genres: ['lofi', 'jazz-hop', 'vibraphone'] },
      { from: 'subtle vinyl crackle', to: 'warm tape hiss' },
    ],
  },
  {
    id: 'rainy-terminal',
    prompt:
      'Instrumental lo-fi piano beat, soft felt piano melody, gentle rain ambience in the background, warm tape saturation, soft kick and brushed snare, slow steady groove at 72 BPM, melancholic but calm, no vocals, no spoken words, no sudden changes, music for studying and focused work.',
    genres: ['lofi', 'piano'],
    moods: ['rainy', 'nostalgic'],
    bpm: 72,
    swaps: [
      { from: 'soft felt piano melody', to: 'soft Rhodes melody', genres: ['lofi', 'rhodes'] },
      { from: 'warm tape saturation', to: 'subtle vinyl crackle' },
    ],
  },
  {
    id: 'dusty-boom-bap',
    prompt:
      'Instrumental mellow boom bap beat, dusty swung drums, warm jazz guitar chords, round deep bass, light vinyl hiss, head-nod groove at 86 BPM, consistent and repetitive, no vocals, no rap, no spoken words, no scratching, no drops, background music for programming.',
    genres: ['boom-bap', 'hip-hop', 'jazz'],
    moods: ['warm', 'focus'],
    bpm: 86,
    swaps: [
      { from: 'warm jazz guitar chords', to: 'warm Rhodes chords', genres: ['boom-bap', 'hip-hop', 'rhodes'] },
      { from: 'warm jazz guitar chords', to: 'soft jazz piano chords', genres: ['boom-bap', 'hip-hop', 'piano'] },
      { from: 'light vinyl hiss', to: 'warm tape saturation' },
    ],
  },
  {
    id: 'deep-focus-minimal',
    prompt:
      'Instrumental minimal lo-fi beat for deep concentration, simple two-chord Rhodes progression, soft sub bass, very soft kick and rim clicks, subtle vinyl texture, hypnotic and repetitive at 75 BPM, almost no melody, nothing that grabs attention, no vocals, no spoken words, no breaks, no drops.',
    genres: ['lofi', 'rhodes'],
    moods: ['focus', 'calm'],
    bpm: 75,
    swaps: [
      { from: 'simple two-chord Rhodes progression', to: 'simple two-chord felt piano progression', genres: ['lofi', 'piano'] },
      { from: 'subtle vinyl texture', to: 'soft tape hiss' },
    ],
  },
  {
    id: 'upright-walk',
    prompt:
      'Instrumental late-night jazz trio, walking upright bass, soft brushed drums, warm piano comping with gentle improvised lines, intimate small-room sound, steady relaxed swing around 90 BPM, unobtrusive, no vocals, no scat singing, no drum solos, no big crescendos, background jazz for deep work.',
    genres: ['jazz', 'piano'],
    moods: ['late-night', 'warm'],
    bpm: 90,
    swaps: [
      { from: 'warm piano comping', to: 'warm vibraphone comping', genres: ['jazz', 'vibraphone'] },
      { from: 'warm piano comping', to: 'mellow hollow-body guitar comping', genres: ['jazz', 'guitar'] },
      { from: 'intimate small-room sound', to: 'warm vintage tape sound' },
    ],
  },
  {
    id: 'piano-after-hours',
    prompt:
      'Instrumental after-hours lo-fi piano, warm intimate upright piano with soft jazzy voicings, light tape wobble, soft brushed beat, quiet and reflective, 70 BPM, steady and gentle, no vocals, no humming, no spoken words, no dramatic dynamics, background music for late-night programming.',
    genres: ['piano', 'lofi', 'jazz'],
    moods: ['late-night', 'nostalgic'],
    bpm: 70,
    swaps: [
      { from: 'warm intimate upright piano', to: 'warm intimate felt piano' },
      { from: 'light tape wobble', to: 'faint vinyl crackle' },
    ],
  },
  {
    id: 'vinyl-jazz-hop',
    prompt:
      'Instrumental jazz hop, soft muted trumpet playing short sparse phrases far in the background, warm Rhodes chords, upright bass, dusty swung drums, vinyl crackle, 80 BPM, mellow and nocturnal, no vocals, no spoken words, no solos, no drops, music for coding.',
    genres: ['jazz-hop', 'jazz'],
    moods: ['late-night', 'mellow'],
    bpm: 80,
    swaps: [
      { from: 'soft muted trumpet', to: 'soft mellow flute' },
      { from: 'soft muted trumpet', to: 'mellow tenor saxophone' },
    ],
  },
  {
    id: 'sunrise-chillhop',
    prompt:
      'Instrumental chillhop beat, soft Rhodes and muted jazz guitar, warm bass, crisp laid-back drums with light swing, gentle optimistic early-morning mood, 84 BPM, smooth repetitive loop with small variations, no vocals, no vocal chops, no spoken words, no drops, background music for working.',
    genres: ['chillhop', 'jazz-hop'],
    moods: ['sunrise', 'warm'],
    bpm: 84,
    swaps: [
      { from: 'soft Rhodes and muted jazz guitar', to: 'soft marimba and muted jazz guitar' },
      { from: 'soft Rhodes and muted jazz guitar', to: 'soft Rhodes and gentle flute' },
    ],
  },
  {
    id: 'guitar-dusk',
    prompt:
      'Instrumental lo-fi hip-hop with clean jazzy electric guitar, soft Rhodes pad, warm bass, relaxed boom bap drums, light vinyl texture, dusk mood, 82 BPM, smooth repetitive groove, no vocals, no spoken words, no guitar solos, no drops, background music for studying.',
    genres: ['lofi', 'hip-hop'],
    moods: ['mellow', 'warm'],
    bpm: 82,
    swaps: [
      { from: 'clean jazzy electric guitar', to: 'warm nylon-string guitar' },
      { from: 'light vinyl texture', to: 'warm tape saturation' },
    ],
  },
  {
    id: 'tape-ambient',
    prompt:
      'Instrumental soft ambient soundscape for deep focus, slow evolving warm synth pads, distant Rhodes notes, gentle tape hiss, no drums or a very subtle soft pulse, calm and spacious, slow 60 BPM feel, no vocals, no choir, no spoken words, no dramatic swells, music for concentration.',
    genres: ['ambient', 'rhodes'],
    moods: ['calm', 'dreamy'],
    bpm: 60,
    swaps: [
      { from: 'distant Rhodes notes', to: 'distant felt piano notes', genres: ['ambient', 'piano'] },
      { from: 'distant Rhodes notes', to: 'distant soft guitar harmonics', genres: ['ambient', 'guitar'] },
    ],
  },
]

/** "Change one thing at a time": BPM moves at most ±4 from the preset. */
export const BPM_SHIFTS = [-4, -2, 2, 4] as const

// ─── randomness & titles ────────────────────────────────────────────────────

/** Small seeded PRNG (mulberry32) so a batch can be reproduced with `--seed`. */
export const seededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T>(random: () => number, items: readonly T[]): T => {
  if (items.length === 0) throw new Error('Cannot pick from an empty list')
  return items[Math.floor(random() * items.length)]!
}

const shuffle = <T>(random: () => number, items: readonly T[]): T[] => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const TITLE_ADJECTIVES = [
  'Quiet', 'Slow', 'Soft', 'Warm', 'Dusty', 'Late', 'Midnight', 'Sleepy', 'Hazy', 'Golden',
  'Faded', 'Low', 'Mellow', 'Gentle', 'Amber', 'Velvet', 'Distant', 'Rainy', 'Foggy', 'Lazy',
  'Silent', 'Blue', 'Cozy', 'Still', 'Paper', 'Analog', 'Cold', 'Lunar', 'Patient', 'Idle',
]
const TITLE_NOUNS = [
  'Compile', 'Cursor', 'Commit', 'Refactor', 'Terminal', 'Kernel', 'Cache', 'Pixel', 'Buffer', 'Loop',
  'Branch', 'Prompt', 'Daemon', 'Thread', 'Socket', 'Patch', 'Diff', 'Build', 'Shell', 'Syntax',
  'Signal', 'Coffee', 'Lamp', 'Window', 'Tape', 'Vinyl', 'Keys', 'Notebook', 'Desk', 'Streetlight',
  'Moon', 'Deploy',
]
const TITLE_HOURS = ['1AM', '2AM', '3AM', '4AM', 'Dawn', 'Dusk', 'Midnight']

/** A short evocative title whose slug is not in `taken`. */
export const makeTitle = (random: () => number, taken: ReadonlySet<string>): string => {
  for (let attempt = 0; attempt < 2000; attempt++) {
    const noun = pick(random, TITLE_NOUNS)
    const title = random() < 0.25 ? `${noun} at ${pick(random, TITLE_HOURS)}` : `${pick(random, TITLE_ADJECTIVES)} ${noun}`
    if (!taken.has(slugify(title))) return title
  }
  throw new Error('Ran out of titles: add words to TITLE_ADJECTIVES / TITLE_NOUNS in src/shared/suno.ts')
}

// ─── batch planning ─────────────────────────────────────────────────────────

export interface BatchOptions {
  count: number
  random: () => number
  /** Titles already used (catalog and queue). Compared by slug. */
  takenTitles: Iterable<string>
  presets?: readonly SunoPreset[]
  now?: Date
}

/**
 * Plans `count` orders spread evenly over the presets. Each order is the preset
 * as is, with its BPM moved, or with one swap: never more than one change.
 */
export const planBatch = ({ count, random, takenTitles, presets = SUNO_PRESETS, now = new Date() }: BatchOptions): SunoOrder[] => {
  if (presets.length === 0) throw new Error('No presets to plan from')
  const taken = new Set([...takenTitles].map(slugify))
  const orders: SunoOrder[] = []
  let cycle: SunoPreset[] = []

  for (let i = 0; i < count; i++) {
    if (cycle.length === 0) cycle = shuffle(random, presets)
    const preset = cycle.pop()!
    const title = makeTitle(random, taken)
    taken.add(slugify(title))

    const base = { title, preset: preset.id, genres: preset.genres, moods: preset.moods, createdAt: now.toISOString(), imported: [] }
    const kind = pick(random, preset.swaps.length > 0 ? ['original', 'bpm', 'swap'] : ['original', 'bpm'])

    if (kind === 'bpm') {
      const bpm = preset.bpm + pick(random, BPM_SHIFTS)
      orders.push({ ...base, variation: `bpm ${bpm}`, prompt: preset.prompt.replace(`${preset.bpm} BPM`, `${bpm} BPM`), bpm })
    } else if (kind === 'swap') {
      const swap = pick(random, preset.swaps)
      orders.push({ ...base, variation: swap.to, prompt: preset.prompt.replace(swap.from, swap.to), genres: swap.genres ?? preset.genres, bpm: preset.bpm })
    } else {
      orders.push({ ...base, variation: 'original', prompt: preset.prompt, bpm: preset.bpm })
    }
  }
  return orders
}

// ─── matching downloads ─────────────────────────────────────────────────────

/** Slug of a downloaded file name or tag title, without browser suffixes like " (1)". */
export const titleKey = (name: string): string =>
  slugify(name.replace(/\.(?:mp3|m4a|ogg|wav)$/i, '').replace(/\s*\(\d+\)\s*$/, ''))

/**
 * Finds the order a downloaded file belongs to. `candidates` are the file name
 * and its tag title. Also accepts `<title>-2`-style duplicates.
 */
export const findOrder = (orders: readonly SunoOrder[], candidates: readonly string[]): SunoOrder | undefined => {
  const keys = candidates.map(titleKey).filter(Boolean)
  return orders.find((order) => {
    const slug = slugify(order.title)
    return keys.some((key) => key === slug || new RegExp(`^${slug}-\\d+$`).test(key))
  })
}

// ─── audio QA ───────────────────────────────────────────────────────────────

/** The automatic part of the SUNO_WORKFLOW.md checklist. Seconds and dB. */
export const AUDIO_QA = {
  minDuration: 150,
  maxDuration: 270,
  maxLeadingSilence: 2,
  maxTrailingSilence: 4,
  /** Mean volume of the last second above this sounds like a cut, not a fade. */
  abruptEndDb: -30,
} as const

export interface AudioMeasurements {
  duration: number
  leadingSilence: number
  trailingSilence: number
  /** Mean volume of the last second, if measured. */
  endVolumeDb: number | null
}

export interface AudioCheck {
  /** Any problem rejects the file. */
  problems: string[]
  /** Warnings only ask for a closer listen. */
  warnings: string[]
}

const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export const checkAudio = (m: AudioMeasurements, qa = AUDIO_QA): AudioCheck => {
  const problems: string[] = []
  const warnings: string[] = []
  if (m.duration < qa.minDuration || m.duration > qa.maxDuration) {
    problems.push(`lasts ${mmss(m.duration)} (allowed ${mmss(qa.minDuration)}–${mmss(qa.maxDuration)})`)
  }
  if (m.leadingSilence > qa.maxLeadingSilence) problems.push(`${m.leadingSilence.toFixed(1)}s of silence at the start`)
  if (m.trailingSilence > qa.maxTrailingSilence) problems.push(`${m.trailingSilence.toFixed(1)}s of silence at the end`)
  if (m.trailingSilence < 0.5 && m.endVolumeDb !== null && m.endVolumeDb > qa.abruptEndDb) {
    warnings.push(`ends loud (${m.endVolumeDb.toFixed(0)} dB in the last second): check it is not cut off`)
  }
  return { problems, warnings }
}

/** Leading and trailing silence (seconds) from ffmpeg `silencedetect` output. */
export const parseSilence = (log: string, duration: number): { leading: number; trailing: number } => {
  const intervals: Array<[number, number]> = []
  let start: number | null = null
  for (const [, kind, at] of log.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (kind === 'start') start = Number(at)
    else if (start !== null) {
      intervals.push([start, Number(at)])
      start = null
    }
  }
  if (start !== null) intervals.push([start, duration])

  const first = intervals[0]
  const last = intervals.at(-1)
  return {
    leading: first && first[0] <= 0.1 ? first[1] : 0,
    trailing: last && last[1] >= duration - 0.1 ? Math.max(0, duration - last[0]) : 0,
  }
}

/** `mean_volume` from ffmpeg `volumedetect` output. */
export const parseMeanVolume = (log: string): number | null => {
  const match = /mean_volume: (-?[\d.]+|-inf) dB/.exec(log)
  if (!match) return null
  return match[1] === '-inf' ? -Infinity : Number(match[1])
}
