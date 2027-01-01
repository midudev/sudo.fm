/** Aurora: northern lights over a frozen fjord. */
import {
  clamp,
  createPixels,
  createRng,
  createStars,
  dither,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  noise,
  overlay,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  reflect,
  terrain,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { pine } from './props.ts'
import { poly } from './shapes.ts'

const GREEN = hex('#4ff0a6')
const TEAL = hex('#35b8b4')
const VIOLET = hex('#8a5bd8')

/** One curtain of light: a wavy lower edge with rays that fade upwards. */
const paintCurtain = (out: Pixels, t: number, base: number, height: number, seed: number, strength: number, bottom: number) => {
  const { w } = out
  for (let x = 0; x < w; x++) {
    const fold = noise(x / 74 + t * 0.03, t * 0.035, seed) * 1.7 + noise(x / 27 - t * 0.05, t * 0.05, seed + 1) * 0.5
    const edge = base + (fold - 1.1) * height * 0.62
    const ray = 0.45 + noise(x / 5 + t * 0.22, t * 0.16, seed + 2) * 0.75
    const fade = clamp(noise(x / 90 - t * 0.02, t * 0.03, seed + 3) * 1.9 - 0.35)
    const reach = height * (0.55 + noise(x / 15, t * 0.09, seed + 4) * 0.6)
    if (fade <= 0) continue
    for (let d = -5; d < reach; d++) {
      const y = Math.round(edge - d)
      if (y < 0 || y >= bottom) continue
      const k = d / reach
      const body = d < 0 ? 1 + d / 5 : (1 - k) ** 1.5
      const level = Math.floor(body * ray * fade * 8 + dither(x, y)) / 8
      if (level <= 0) continue
      const color = k < 0.34 ? mix(GREEN, TEAL, k * 2.9) : mix(TEAL, VIOLET, clamp((k - 0.34) * 2))
      tint(out, x, y, color, level * strength)
    }
  }
}

export const createAurora: SceneFactory = (w, h) => {
  const lake = Math.round(h * 0.7)
  const sky = createPixels(w, h)
  gradient(sky, 0, lake, ['#040a1c', '#07142c', '#0b2240', '#123752', '#1f5560'], 14)
  const stars = createStars(w, Math.round(lake * 0.85), 57, 1.3)

  const land = createPixels(w, h)
  const ridge = (x: number) => {
    const broad = noise(x / 66, 0, 37) * 0.62 + noise(x / 21, 0, 38) * 0.28 + noise(x / 6, 0, 39) * 0.1
    return lake - 6 - broad * Math.min(w, h) * 0.3
  }
  terrain(land, ridge, lake, (x, y, top) => {
    // The edge between light and shade runs down each slope instead of straight down
    const side = x + (y - top) * 0.55
    const lit = ridge(side - 4) > ridge(side + 4)
    const snow = y < top + 9 + noise(x / 5, y / 9, 40) * 22
    const tone = snow ? (lit ? hex('#8fb9c4') : hex('#3f6a80')) : lit ? hex('#2a5064') : hex('#173447')
    return mix(tone, hex('#123044'), Math.floor(clamp((y - top) / 60) * 6 + dither(x, y)) / 8)
  })
  const rng = createRng(6)
  for (let x = -3; x < w + 5; x += 5 + Math.floor(rng() * 7)) pine(land, x, lake - 1, 9 + Math.round(rng() * 13), hex('#081a28'))
  rect(land, 0, lake - 2, w, 2, hex('#0c2030'))

  // A red cabin on the shore with its jetty
  const cx = Math.round(w * 0.3)
  const base = lake - 1
  rect(land, cx - 15, base - 15, 30, 15, hex('#8e3535'))
  for (let x = -12; x < 15; x += 5) rect(land, cx + x, base - 15, 1, 15, hex('#6c282c'))
  poly(land, [[cx - 20, base - 14], [cx - 13, base - 28], [cx + 13, base - 28], [cx + 20, base - 14]], hex('#c6dfe2'))
  rect(land, cx - 20, base - 15, 41, 1, hex('#7aa0ac'))
  rect(land, cx + 5, base - 34, 5, 8, hex('#3b2a33'))
  rect(land, cx - 10, base - 11, 8, 7, hex('#ffd386'))
  rect(land, cx - 6, base - 11, 1, 7, hex('#6c282c'))
  rect(land, cx + 4, base - 11, 6, 11, hex('#e8eee6'))
  rect(land, cx + 5, base - 10, 4, 4, hex('#ffd386'))
  rect(land, cx - 26, base, 60, 2, hex('#33454c'))
  glow(land, cx - 2, base - 6, 34, 20, hex('#ffc270'), 0.34, 0, lake)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#eafcff'))
      const height = lake * 0.5
      paintCurtain(out, t, lake * 0.5, height * 0.85, 101, 0.5, lake)
      paintCurtain(out, t * 1.2 + 40, lake * 0.66, height, 131, 0.78, lake)
      paintFlash(out, lightning(t, storm) * 0.2, hex('#dcf6ff'), lake)
      overlay(out, land)
      for (let i = 0; i < 5; i++) {
        const age = (t * 0.07 + i / 5) % 1
        const r = 1 + age * 4
        rect(out, cx + 7 + age * 13 - r / 2, base - 37 - age * 26, 1, 1, hex('#9fc4cc'))
        for (let a = 0; a < 14; a++) tint(out, cx + 7 + age * 13 + Math.cos(a) * r, base - 37 - age * 26 + Math.sin(a) * r, hex('#a9ccd2'), 0.3 * (1 - age))
      }
      reflect(out, lake, t * 0.5, hex('#05101e'), { near: 0.24, far: 0.94, sway: 0.55 })
      // Cracks and drifts on the ice
      for (let y = lake + 2; y < h; y += 3) {
        const k = (y - lake) / (h - lake)
        for (let x = 0; x < w; x++) if (noise(x / (16 + k * 40), y * 1.7, 44) > 0.74) tint(out, x, y, hex('#a6dcd8'), 0.16 * (1 - k))
      }
      paintRain(out, t, Math.max(rain, storm), hex('#c9e9ea'))
    },
  }
}
