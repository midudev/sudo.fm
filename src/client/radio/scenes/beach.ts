/** Playa: moonlight on the water, two palm trees and a boat in no hurry. */
import {
  clamp,
  createClouds,
  createPixels,
  createStars,
  disc,
  dither,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  noise,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  scroll,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { line, poly } from './shapes.ts'

const MOON = hex('#f4fbe6')
const PALM = hex('#071a26')
const PALM_LIT = hex('#1d4a52')
const FOAM = hex('#cdeee0')

const paintPalm = (out: Pixels, x: number, base: number, height: number, lean: number, t: number) => {
  const sway = Math.sin(t * 0.7 + x) * 1.4
  let tx = x
  let ty = base
  for (let i = 0; i <= height; i++) {
    const k = i / height
    tx = x + lean * k ** 1.7 + sway * k * k
    ty = base - i
    const thick = k < 0.08 ? 7 : k < 0.5 ? 5 : 4
    rect(out, tx - thick / 2, ty, thick, 1, PALM)
    if (i % 6 === 0) rect(out, tx - thick / 2, ty, thick - 1, 1, PALM_LIT)
  }
  const size = height * 0.52
  for (const [angle, length] of [[-2.9, 1], [-2.35, 0.95], [-1.85, 0.72], [-1.25, 0.72], [-0.8, 0.95], [-0.25, 1], [0.35, 0.66], [2.8, 0.66]] as const) {
    const steps = Math.round(size * length)
    let last = ty
    for (let i = 0; i < steps; i++) {
      const k = i / steps
      const fx = tx + Math.cos(angle) * i + sway * k
      const fy = ty + Math.sin(angle) * i * 0.8 + k * k * size * 0.62 + Math.sin(t * 1.1 + angle * 3) * k * 1.2
      // Leaflets hang from the rib, longer in the middle
      const hang = Math.round(Math.sin(Math.min(1, k * 1.15) * Math.PI) * 8 * length) + 1
      const drop = Math.abs(fy - last) + 1
      rect(out, fx, Math.min(fy, last), 2, Math.max(drop, i % 2 === 0 ? hang : hang - 3), PALM)
      last = fy
      if (k < 0.9) rect(out, fx, fy, 1, 1, PALM_LIT)
    }
  }
  disc(out, tx - 3, ty + 4, 2, PALM)
  disc(out, tx + 3, ty + 5, 2, PALM)
}

export const createBeach: SceneFactory = (w, h) => {
  const horizon = Math.round(h * 0.56)
  const shore = Math.round(h * 0.76)
  const moonX = Math.round(w * 0.58)
  const moonR = Math.round(Math.min(w, h) * 0.075)
  const moonY = horizon - Math.round(Math.min(w, h) * 0.24)

  const back = createPixels(w, h)
  gradient(back, 0, horizon, ['#061527', '#0a2840', '#11455a', '#22697a', '#4f9c9a', '#8fcab4'], 18)
  gradient(back, horizon, shore + 12, ['#5fb0a6', '#2c7f88', '#155a6c', '#0f4358'], 13)
  glow(back, moonX, moonY, moonR * 5.5, moonR * 5, hex('#dcf6dd'), 0.4, 0, horizon)
  disc(back, moonX, moonY, moonR, MOON)
  disc(back, moonX - 6, moonY - 4, 3, hex('#dcebd0'))
  disc(back, moonX + 5, moonY + 5, 2, hex('#dcebd0'))
  disc(back, moonX + 3, moonY - 8, 1, hex('#dcebd0'))
  // An island far away
  for (let i = 0; i < 70; i++) {
    const x = Math.round(w * 0.2) + i
    const top = Math.sin((i / 70) * Math.PI) * 11 + noise(i / 6, 0, 3) * 4
    rect(back, x, horizon - top, 1, top, hex('#2a6c78'))
  }
  const stars = createStars(w, Math.round(horizon * 0.7), 88, 0.9).filter((s) => Math.hypot(s.x - moonX, s.y - moonY) > moonR + 8)
  const clouds = createClouds(w, Math.round(horizon * 0.5), 29, 0.3, (_, density) => hex(density > 0.05 ? '#5fa3a3' : '#3b7f88'))

  const sand = [hex('#3c5660'), hex('#26404c'), hex('#142b38'), hex('#0a1b27'), hex('#071420')]

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, MOON)
      scroll(out, clouds, Math.round(horizon * 0.46), t * 1.1)
      disc(out, moonX, moonY, moonR - 1, MOON)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#dff2f2'), horizon)

      // Moon glitter: a broken path of light that widens towards the beach
      for (let y = horizon; y < shore + 8; y++) {
        const k = (y - horizon) / (shore - horizon)
        const half = moonR * 0.7 + k * moonR * 2.1
        for (let x = Math.round(moonX - half); x <= moonX + half; x++) {
          const edge = 1 - Math.abs(x - moonX) / half
          const n = noise(x / (4 + k * 9) + Math.sin(t * 0.5 + y) * 0.35, y * 0.9 + Math.floor(t * 1.6 + y * 0.37), 7)
          if (n < 0.68 - edge * 0.34) continue
          tint(out, x, y, hex('#e6fbe2'), 0.4 + edge * 0.45)
        }
      }
      for (let row = 0; row < 11; row++) {
        const k = row / 11
        const y = horizon + 3 + k ** 1.4 * (shore - horizon)
        for (let x = 0; x < w; x++) {
          const n = noise(x / (12 + k * 30) + t * 0.12 * (row % 2 === 0 ? 1 : -1) + row * 5.1, row, 23)
          if (n > 0.62) tint(out, x, y + Math.sin(x / 19 + t * 0.5 + row), FOAM, 0.2)
        }
      }

      // Sailboat
      const bx = ((t * 1.3 + w * 0.24) % (w + 60)) - 30
      const by = horizon + 5 + Math.round(Math.sin(t * 0.8) * 0.8)
      poly(out, [[bx - 9, by - 3], [bx + 11, by - 3], [bx + 7, by + 1], [bx - 6, by + 1]], hex('#0d2c3c'))
      line(out, bx, by - 20, bx, by - 3, 1, hex('#0d2c3c'))
      poly(out, [[bx + 1, by - 20], [bx + 10, by - 5], [bx + 1, by - 5]], hex('#dff0dc'))
      poly(out, [[bx - 1, by - 17], [bx - 1, by - 5], [bx - 7, by - 5]], hex('#a9cdc4'))

      // Waves reach the sand and slide back
      for (let x = 0; x < w; x++) {
        const wash = Math.sin(t * 0.55) * 4 + Math.sin(x / 31 + t * 0.3) * 2.4 + noise(x / 22, t * 0.1, 5) * 5
        const edge = Math.round(shore + wash)
        for (let y = edge; y < h; y++) {
          const k = clamp((y - shore) / (h - shore)) * 4.6
          const wet = y < edge + 5 ? 0.9 : 0
          const tone = sand[clamp(Math.floor(k + wet + dither(x, y)), 0, 4)]!
          out.data[y * w + x] = tone
        }
        if (noise(x / 5, t * 0.4, 8) > 0.25) tint(out, x, edge, FOAM, 0.95)
        tint(out, x, edge - 1, FOAM, 0.6)
        if (noise(x / 9, t * 0.3, 11) > 0.5) tint(out, x, edge - 3 - noise(x / 13, t * 0.2, 2) * 3, FOAM, 0.4)
      }

      const palmX = Math.round(w * 0.5 - Math.min(w * 0.36, 158))
      paintPalm(out, palmX, shore + 24, Math.round(Math.min(w, h) * 0.52), 34, t)
      paintPalm(out, palmX - 14, shore + 28, Math.round(Math.min(w, h) * 0.36), -16, t + 3)
      for (let i = 0; i < 17; i++) {
        const gx = palmX - 24 + i * 2.6
        line(out, gx, shore + 30, gx + (i - 8) * 0.9, shore + 20 - Math.sin(i * 1.9) * 4, 1, mix(PALM, PALM_LIT, 0.3))
      }
      paintRain(out, t, Math.max(rain, storm), hex('#c8e6e0'))
    },
  }
}
