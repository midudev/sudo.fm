import { describe, expect, test } from 'bun:test'
import { SCENES } from '../../../shared/scenes.ts'
import { loadScene } from './index.ts'
import { createPixels, crossfade, hex, lightning, mix } from './pixels.ts'

const FACTORIES = new Map(await Promise.all(SCENES.map(async ({ id }) => [id, await loadScene(id)] as const)))

const SIZES = [
  [427, 233],
  [234, 506],
  [573, 240],
  [320, 200],
] as const

const render = (id: (typeof SCENES)[number]['id'], w: number, h: number, t: number, weather = { rain: 0, storm: 0 }) => {
  const out = createPixels(w, h)
  FACTORIES.get(id)!(w, h).paint(out, t, weather)
  return out.data
}

const brightness = (color: number) =>
  ((color & 255) * 0.299 + ((color >> 8) & 255) * 0.587 + ((color >> 16) & 255) * 0.114) / 255

describe('pixel scenes', () => {
  for (const { id } of SCENES) {
    test(`${id} fills every pixel at any window shape`, () => {
      for (const [w, h] of SIZES) {
        for (const weather of [{ rain: 0, storm: 0 }, { rain: 1, storm: 1 }]) {
          const holes = render(id, w, h, 19.3, weather).filter((color) => color >>> 24 !== 255).length
          expect(holes).toBe(0)
        }
      }
    })

    test(`${id} is deterministic and never jumps between frames`, () => {
      const a = render(id, 320, 200, 7)
      expect(render(id, 320, 200, 7)).toEqual(a)
      const b = render(id, 320, 200, 7 + 1 / 12)
      const moved = a.reduce((sum, color, i) => sum + Math.abs(brightness(color) - brightness(b[i]!)), 0) / a.length
      expect(moved).toBeLessThan(0.01)
    })
  }

  test('packs and mixes colors', () => {
    expect(hex('#102030')).toBe(0xff302010)
    expect(mix(hex('#000000'), hex('#ffffff'), 0)).toBe(hex('#000000'))
    expect(mix(hex('#000000'), hex('#ffffff'), 1)).toBe(hex('#ffffff'))
  })

  test('crossfades from one scene to the other without popping', () => {
    const at = (progress: number) => {
      const out = createPixels(8, 8)
      const next = createPixels(8, 8)
      out.data.fill(hex('#000000'))
      next.data.fill(hex('#ffffff'))
      crossfade(out, next, progress)
      return [...out.data].map(brightness)
    }
    expect(at(0).every((level) => level === 0)).toBe(true)
    expect(at(1).every((level) => level === 1)).toBe(true)
    // At 60 FPS for two seconds no pixel moves more than a small step
    for (let i = 1; i <= 120; i++) {
      const before = at((i - 1) / 120)
      at(i / 120).forEach((level, p) => {
        expect(level - before[p]!).toBeGreaterThanOrEqual(0)
        expect(level - before[p]!).toBeLessThan(0.03)
      })
    }
  })

  test('lightning only shows with a storm and stays rare', () => {
    expect(lightning(0.3, 0)).toBe(0)
    expect(lightning(0.3, 1)).toBeGreaterThan(0)
    expect(lightning(10, 1)).toBe(0)
  })
})
