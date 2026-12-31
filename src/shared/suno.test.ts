import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'bun:test'
import { normalizeTags, slugify, TRACK_ID_PATTERN } from './catalog.ts'
import {
  BPM_SHIFTS,
  checkAudio,
  findOrder,
  makeTitle,
  parseMeanVolume,
  parseSilence,
  planBatch,
  seededRandom,
  SUNO_EXCLUDE_STYLES,
  SUNO_PRESETS,
  titleKey,
  type SunoOrder,
} from './suno.ts'

const occurrences = (text: string, phrase: string) => text.split(phrase).length - 1

describe('SUNO_PRESETS', () => {
  it.each(SUNO_PRESETS.map((p) => [p.id, p] as const))('%s keeps the ship.fm identity and is variable', (_id, preset) => {
    expect(preset.id).toMatch(TRACK_ID_PATTERN)
    expect(preset.prompt).toMatch(/^Instrumental /)
    expect(preset.prompt).toContain('no vocals')
    expect(occurrences(preset.prompt, `${preset.bpm} BPM`)).toBe(1)
    expect(normalizeTags(preset.genres)).toEqual(preset.genres)
    expect(normalizeTags(preset.moods)).toEqual(preset.moods)
    for (const swap of preset.swaps) {
      expect(occurrences(preset.prompt, swap.from)).toBe(1)
      if (swap.genres) expect(normalizeTags(swap.genres)).toEqual(swap.genres)
    }
  })

  it('has unique ids', () => {
    expect(new Set(SUNO_PRESETS.map((p) => p.id)).size).toBe(SUNO_PRESETS.length)
  })

  it('matches SUNO_WORKFLOW.md', () => {
    const doc = readFileSync(new URL('../../SUNO_WORKFLOW.md', import.meta.url), 'utf8')
    expect(doc).toContain(SUNO_EXCLUDE_STYLES)
    for (const preset of SUNO_PRESETS) {
      expect(doc).toContain(`### \`${preset.id}\``)
      expect(doc).toContain(preset.prompt)
      expect(doc).toContain(`--genres ${preset.genres.join(',')} --moods ${preset.moods.join(',')} --bpm ${preset.bpm}`)
    }
  })
})

describe('makeTitle', () => {
  it('never reuses a taken title', () => {
    const random = seededRandom(1)
    const taken = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const title = makeTitle(random, taken)
      expect(taken.has(slugify(title))).toBe(false)
      taken.add(slugify(title))
    }
  })
})

describe('planBatch', () => {
  const now = new Date('2026-10-07T20:00:00.000Z')

  it('is reproducible with a seed', () => {
    const a = planBatch({ count: 12, random: seededRandom(42), takenTitles: [], now })
    const b = planBatch({ count: 12, random: seededRandom(42), takenTitles: [], now })
    expect(a).toEqual(b)
  })

  it('spreads orders evenly over the presets', () => {
    const orders = planBatch({ count: SUNO_PRESETS.length * 2, random: seededRandom(7), takenTitles: [], now })
    const perPreset = new Map<string, number>()
    for (const o of orders) perPreset.set(o.preset, (perPreset.get(o.preset) ?? 0) + 1)
    expect(perPreset.size).toBe(SUNO_PRESETS.length)
    expect([...perPreset.values()].every((n) => n === 2)).toBe(true)
  })

  it('uses fresh, unique titles', () => {
    const orders = planBatch({ count: 50, random: seededRandom(3), takenTitles: ['Quiet Compile'], now })
    const slugs = orders.map((o) => slugify(o.title))
    expect(new Set(slugs).size).toBe(50)
    expect(slugs).not.toContain('quiet-compile')
  })

  it('changes at most one thing per order', () => {
    const orders = planBatch({ count: 200, random: seededRandom(9), takenTitles: [], now })
    const kinds = new Set<string>()
    for (const order of orders) {
      const preset = SUNO_PRESETS.find((p) => p.id === order.preset)!
      expect(order.createdAt).toBe(now.toISOString())
      expect(order.imported).toEqual([])
      expect(order.moods).toEqual(preset.moods)
      if (order.variation === 'original') {
        kinds.add('original')
        expect(order).toMatchObject({ prompt: preset.prompt, bpm: preset.bpm, genres: preset.genres })
      } else if (order.variation.startsWith('bpm ')) {
        kinds.add('bpm')
        expect<readonly number[]>(BPM_SHIFTS).toContain(order.bpm - preset.bpm)
        expect(order.prompt).toBe(preset.prompt.replace(`${preset.bpm} BPM`, `${order.bpm} BPM`))
        expect(order.genres).toEqual(preset.genres)
      } else {
        kinds.add('swap')
        const swap = preset.swaps.find((s) => s.to === order.variation)!
        expect(order.prompt).toBe(preset.prompt.replace(swap.from, swap.to))
        expect(order.bpm).toBe(preset.bpm)
        expect(order.genres).toEqual(swap.genres ?? preset.genres)
      }
    }
    expect(kinds).toEqual(new Set(['original', 'bpm', 'swap']))
  })

  it('only uses the requested presets', () => {
    const presets = SUNO_PRESETS.filter((p) => p.id === 'tape-ambient')
    const orders = planBatch({ count: 5, random: seededRandom(1), takenTitles: [], presets, now })
    expect(orders.every((o) => o.preset === 'tape-ambient')).toBe(true)
  })
})

describe('findOrder', () => {
  const order = (title: string): SunoOrder => ({
    title,
    preset: 'midnight-rhodes',
    variation: 'original',
    prompt: '',
    genres: [],
    moods: [],
    bpm: 78,
    createdAt: '2026-10-07T20:00:00.000Z',
    imported: [],
  })
  const orders = [order('Quiet Compile'), order('Refactor at 3AM')]

  it('matches Suno downloads by file name, including duplicates', () => {
    expect(findOrder(orders, ['Quiet Compile.mp3'])?.title).toBe('Quiet Compile')
    expect(findOrder(orders, ['Quiet Compile (1).mp3'])?.title).toBe('Quiet Compile')
    expect(findOrder(orders, ['quiet-compile-2.mp3'])?.title).toBe('Quiet Compile')
    expect(findOrder(orders, ['Refactor at 3AM.mp3'])?.title).toBe('Refactor at 3AM')
  })

  it('falls back to the tag title', () => {
    expect(findOrder(orders, ['a1b2c3d4-song.mp3', 'Refactor at 3AM'])?.title).toBe('Refactor at 3AM')
  })

  it('ignores unrelated files', () => {
    expect(findOrder(orders, ['Quiet Compiler.mp3'])).toBeUndefined()
    expect(findOrder(orders, ['invoice.mp3', ''])).toBeUndefined()
  })

  it('normalises keys', () => {
    expect(titleKey('Refactor at 3AM (2).m4a')).toBe('refactor-at-3am')
  })
})

describe('audio QA', () => {
  const ok = { duration: 200, leadingSilence: 0, trailingSilence: 1.5, endVolumeDb: -60 }

  it('accepts a clean track', () => {
    expect(checkAudio(ok)).toEqual({ problems: [], warnings: [] })
  })

  it('rejects bad durations and long silences', () => {
    expect(checkAudio({ ...ok, duration: 149 }).problems).toEqual(['lasts 2:29 (allowed 2:30–4:30)'])
    expect(checkAudio({ ...ok, duration: 271 }).problems).toHaveLength(1)
    expect(checkAudio({ ...ok, leadingSilence: 3 }).problems).toEqual(['3.0s of silence at the start'])
    expect(checkAudio({ ...ok, trailingSilence: 8 }).problems).toEqual(['8.0s of silence at the end'])
  })

  it('warns when the end sounds cut off', () => {
    expect(checkAudio({ ...ok, trailingSilence: 0, endVolumeDb: -14 }).warnings).toHaveLength(1)
    expect(checkAudio({ ...ok, trailingSilence: 0, endVolumeDb: null }).warnings).toEqual([])
  })

  it('parses ffmpeg silencedetect output', () => {
    const log = [
      '[Parsed_silencedetect_0 @ 0x1] silence_start: -0.0012',
      '[Parsed_silencedetect_0 @ 0x1] silence_end: 3.000068 | silence_duration: 3.0012',
      '[Parsed_silencedetect_0 @ 0x1] silence_start: 80',
      '[Parsed_silencedetect_0 @ 0x1] silence_end: 82 | silence_duration: 2',
      '[Parsed_silencedetect_0 @ 0x1] silence_start: 194',
      '[Parsed_silencedetect_0 @ 0x1] silence_end: 200 | silence_duration: 6',
    ].join('\n')
    expect(parseSilence(log, 200)).toEqual({ leading: 3.000068, trailing: 6 })
    expect(parseSilence('silence_start: 197', 200)).toEqual({ leading: 0, trailing: 3 })
    expect(parseSilence('silence_start: 80\nsilence_end: 82', 200)).toEqual({ leading: 0, trailing: 0 })
    expect(parseSilence('', 200)).toEqual({ leading: 0, trailing: 0 })
  })

  it('parses ffmpeg volumedetect output', () => {
    expect(parseMeanVolume('[Parsed_volumedetect_0 @ 0x1] mean_volume: -23.4 dB')).toBe(-23.4)
    expect(parseMeanVolume('mean_volume: -inf dB')).toBe(-Infinity)
    expect(parseMeanVolume('nothing')).toBeNull()
  })
})
