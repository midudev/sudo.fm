/** Cerezos: a torii standing in still water while the petals come down. */
import {
  clamp,
  createClouds,
  createPixels,
  createRng,
  disc,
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
  rect,
  reflect,
  scroll,
  terrain,
  tint,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

const RED = hex('#c4473f')
const RED_LIGHT = hex('#ea7a5c')
const RED_DARK = hex('#7f2b3b')
const INK = hex('#2a1730')
const BARK = hex('#2e1a33')
const BLOSSOM = ['#8f4a78', '#c76f97', '#ee9fb6', '#ffd0d6'].map(hex)

export const createSakura: SceneFactory = (w, h) => {
  const water = Math.round(h * 0.68)
  const cx = Math.round(w * 0.47)
  const sunX = cx
  const sunY = water - Math.round(Math.min(w, h) * 0.26)

  const sky = createPixels(w, h)
  gradient(sky, 0, water, ['#3a2b5c', '#64407a', '#9b5a8e', '#d17f97', '#f2aa9f', '#fcd3b4'], 18)
  glow(sky, sunX, sunY, 110, 90, hex('#ffe9cf'), 0.55)
  disc(sky, sunX, sunY, Math.round(Math.min(w, h) * 0.13), hex('#fff0dc'))
  const clouds = createClouds(w, Math.round(water * 0.5), 53, 0.3, (y) => mix(hex('#b06a93'), hex('#ffd2bd'), y / (water * 0.5)))

  const land = createPixels(w, h)
  // A snow-capped volcano and low hills in the haze
  const peakX = Math.round(w * 0.47 + Math.min(118, w * 0.34))
  const peak = water - Math.round(Math.min(w, h) * 0.37)
  terrain(
    land,
    (x) => {
      const d = Math.abs(x - peakX)
      return d < 8 ? peak + noise(x / 2, 0, 3) * 2 : peak + (d - 8) ** 0.93 * 0.72
    },
    water,
    (x, y) => {
      const snow = peak + 15 + noise(x / 4, 0, 5) * 15
      const haze = clamp((y - peak) / (water - peak))
      const tone = y < snow ? (x < peakX + 3 ? hex('#fff1ea') : hex('#dcb3c8')) : x < peakX + (y - peak) * 0.2 ? hex('#9a6796') : hex('#80548a')
      return mix(tone, hex('#eda7a4'), Math.floor(haze * 7 + dither(x, y)) / 9)
    },
  )
  terrain(land, (x) => water - 6 - noise(x / 48, 0, 12) * 17, water, hex('#93587f'))
  terrain(land, (x) => water - 1 - noise(x / 26, 0, 31) * 9, water, hex('#663d69'))

  // Torii
  const top = water - 82
  for (const side of [-1, 1]) {
    const px = cx + side * 34
    poly(land, [[px - 4 - side, water], [px - 3, top + 14], [px + 4, top + 14], [px + 5 - side, water]], RED)
    line(land, px - 3, top + 15, px - 4 - side, water, 2, RED_LIGHT)
    rect(land, px + 3, top + 16, 2, water - top - 16, RED_DARK)
    rect(land, px - 6, water - 5, 13, 5, INK)
  }
  rect(land, cx - 45, top + 26, 91, 7, RED)
  rect(land, cx - 45, top + 26, 91, 1, RED_LIGHT)
  rect(land, cx - 45, top + 32, 91, 1, RED_DARK)
  rect(land, cx - 4, top + 12, 9, 14, INK)
  rect(land, cx - 3, top + 13, 7, 12, hex('#e9b866'))
  // The top beam curves up at both ends
  for (let x = -58; x <= 58; x++) {
    const lift = Math.round((Math.abs(x) / 58) ** 2.6 * 7)
    rect(land, cx + x, top + 6 - lift, 1, 7, RED)
    rect(land, cx + x, top + 12 - lift, 1, 1, RED_DARK)
    rect(land, cx + x, top + 2 - lift, 1, 4, INK)
    rect(land, cx + x, top + 1 - lift, 1, 1, hex('#5c3a5a'))
  }
  // Twisted rope with paper streamers
  for (let x = -30; x <= 30; x++) {
    const sag = Math.round((1 - (x / 30) ** 2) * 6)
    rect(land, cx + x, top + 35 + sag, 1, 2, hex(Math.abs(x) % 4 < 2 ? '#f6dfae' : '#c79c68'))
    if (Math.abs(x) % 15 === 8) for (let i = 0; i < 4; i++) rect(land, cx + x + (i % 2), top + 37 + sag + i * 2, 3, 2, hex('#fff6ea'))
  }

  // A blossoming branch hangs into the frame
  const branch = createPixels(w, h)
  const rng = createRng(2)
  const ends: [number, number, number][] = []
  const grow = (x: number, y: number, angle: number, length: number, thick: number) => {
    const ex = x + Math.cos(angle) * length
    const ey = y + Math.sin(angle) * length
    line(branch, x, y, ex, ey, thick, BARK)
    ends.push([x + (ex - x) * 0.6, y + (ey - y) * 0.6, thick], [ex, ey, thick])
    if (length < 11) return
    grow(ex, ey, angle + 0.1 + rng() * 0.25, length * 0.74, Math.max(1, thick - 1.4))
    grow(ex, ey, angle - 0.35 - rng() * 0.4, length * 0.6, Math.max(1, thick - 2))
    if (rng() < 0.6) grow(x + (ex - x) * 0.5, y + (ey - y) * 0.5, angle + 0.6, length * 0.46, 1)
  }
  grow(-6, Math.round(h * 0.07), 0.08, Math.min(42, w * 0.15), 6)
  for (const tone of [0, 1, 2, 3]) {
    for (const [x, y, thick] of ends) {
      if (thick > 5) continue
      const puffs = tone === 3 ? 3 : 2
      for (let i = 0; i < puffs; i++) {
        const spread = 9 - tone * 1.2
        ellipse(
          branch,
          x + (rng() - 0.5) * spread * 1.7 - tone * 0.6,
          y + (rng() - 0.5) * spread - tone * 1.1 + 3,
          tone === 3 ? 1 : 5.4 - tone * 1.3,
          tone === 3 ? 0.6 : 4 - tone,
          BLOSSOM[tone]!,
        )
      }
    }
  }

  const petals = Array.from({ length: Math.round((w * h) / 2100) }, () => ({
    x: rng(),
    y: rng(),
    speed: 7 + rng() * 9,
    phase: rng() * 6.3,
    tone: BLOSSOM[2 + Math.floor(rng() * 2)]!,
  }))

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      scroll(out, clouds, Math.round(water * 0.2), t * 1.2)
      paintFlash(out, lightning(t, storm) * 0.2, hex('#fff0f4'), water)
      overlay(out, land)
      reflect(out, water, t, hex('#2c1a3c'), { near: 0.16, far: 0.96, sway: 0.7 })
      for (let x = 0; x < w; x++) if (noise(x / 9, t * 0.2, 4) > 0.6) tint(out, x, water, hex('#ffe3d2'), 0.3)
      // Petals that already landed
      for (let i = 0; i < w / 7; i++) {
        const px = (i * 53.7 + t * 1.5) % w
        tint(out, px, water + 4 + ((i * 29.3) % (h - water - 4)), BLOSSOM[2]!, 0.7)
      }
      overlay(out, branch)
      for (const petal of petals) {
        const fall = (petal.y * h + t * petal.speed) % h
        const px = (petal.x * w + t * 6 + Math.sin(t * 0.9 + petal.phase) * 9) % w
        const turned = Math.sin(t * 2.2 + petal.phase) > 0
        rect(out, px, fall, turned ? 2 : 1, turned ? 1 : 2, petal.tone)
      }
      paintRain(out, t, Math.max(rain, storm), hex('#ffe1e6'))
    },
  }
}
