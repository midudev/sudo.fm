/** Azotea: string lights over the city while the sun goes down. */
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
  overlay,
  paintFlash,
  paintRain,
  rect,
  scroll,
  type Color,
  type SceneFactory,
} from './pixels.ts'

const ROOF = hex('#1b0f24')
const ROOF_EDGE = hex('#6a3550')
const ROOF_LIT = hex('#34193a')
const BULB = hex('#ffe9b0')

export const createTerrace: SceneFactory = (w, h) => {
  const parapet = Math.round(h * 0.77)
  const horizon = Math.round(h * 0.68)
  const sunX = Math.round(w * 0.5)
  const sunR = Math.round(Math.min(w, h) * 0.12)
  const sunY = horizon - Math.round(sunR * 1.1)

  const sky = createPixels(w, h)
  gradient(sky, 0, horizon, ['#271640', '#4a2050', '#7d305a', '#b64a5c', '#e2745a', '#f7a266', '#fdcb85'], 20)
  glow(sky, sunX, sunY, sunR * 4.6, sunR * 3.6, hex('#ffd894'), 0.55)
  disc(sky, sunX, sunY, sunR, hex('#fff0c9'))

  // Long thin clouds
  const cloudTop = Math.round(horizon * 0.24)
  const clouds = createClouds(w, Math.round(horizon * 0.62), 61, 0.31, (y) =>
    mix(hex('#a34463'), hex('#ffc184'), clamp(((y + cloudTop) / horizon - 0.3) * 1.7)),
  )

  const city = createPixels(w, h)
  const skyline = (seed: number, min: number, max: number, color: Color, foot: Color, lights: number) => {
    const rng = createRng(seed)
    for (let x = -8; x < w; ) {
      const bw = 12 + Math.floor(rng() * 22)
      const bh = Math.round(min + rng() * (max - min))
      const top = horizon - bh
      const cap = rng()
      if (cap < 0.22) rect(city, x + Math.floor(bw / 2), top - 9, 1, 9, color)
      else if (cap < 0.5) rect(city, x + 3, top - 4, Math.max(4, bw - 9), 4, color)
      for (let y = top; y < parapet; y++) {
        const haze = Math.floor(clamp((y - top) / (parapet - top)) * 6 + dither(x, y)) / 6
        rect(city, x, y, bw, 1, mix(color, foot, haze * 0.5))
      }
      for (let y = top + 5; y < parapet - 3; y += 6) {
        for (let wx = x + 3; wx < x + bw - 3; wx += 5) if (rng() < lights) rect(city, wx, y, 2, 2, hex('#ffd08a'))
      }
      x += bw
    }
  }
  skyline(12, h * 0.06, h * 0.19, hex('#c2605f'), hex('#ee9566'), 0)
  skyline(33, h * 0.01, h * 0.12, hex('#83375a'), hex('#b85560'), 0.05)
  skyline(51, -h * 0.05, h * 0.045, hex('#4b2145'), hex('#6b2d50'), 0.12)

  // Our rooftop
  rect(city, 0, parapet, w, h, ROOF)
  rect(city, 0, parapet, w, 1, ROOF_EDGE)
  rect(city, 0, parapet + 1, w, 3, ROOF_LIT)
  for (let y = parapet + 4; y < h; y++) {
    const k = clamp((y - parapet) / (h - parapet))
    for (let x = 0; x < w; x++) if (k * 1.3 > dither(x, y)) city.data[y * w + x] = hex('#140b1b')
  }

  // A deck chair facing the sunset and a potted olive tree
  const chair = Math.round(w * 0.5 - 50)
  const seat = parapet + 3
  for (let i = 0; i < 26; i++) rect(city, chair - 15 + i * 0.62, seat - 29 + i, 4, 1, ROOF)
  rect(city, chair - 1, seat - 8, 34, 3, ROOF)
  rect(city, chair + 28, seat - 7, 2, 10, ROOF)
  rect(city, chair + 2, seat - 7, 2, 10, ROOF)
  rect(city, chair - 9, seat - 15, 26, 1, ROOF)
  rect(city, chair + 15, seat - 15, 2, 8, ROOF)
  const tree = Math.round(w * 0.5 + 64)
  rect(city, tree - 7, seat - 13, 15, 14, ROOF)
  rect(city, tree - 8, seat - 14, 17, 2, ROOF)
  rect(city, tree, seat - 30, 2, 17, ROOF)
  for (const [dx, dy, r] of [[-8, 1, 6], [8, 1, 6], [-4, -5, 7], [5, -6, 7], [0, 0, 8]] as const) {
    disc(city, tree + dx, seat - 38 + dy, r, ROOF)
  }

  // Poles and the wire between them
  const poleH = Math.round(h * 0.4)
  const poles = [Math.round(w * 0.5 - Math.min(w * 0.42, 176)), Math.round(w * 0.5 + Math.min(w * 0.42, 176))] as const
  const wireY = parapet - poleH
  for (const x of poles) rect(city, x, wireY - 2, 2, poleH + 4, ROOF)
  const spans = [
    [poles[0] - (poles[1] - poles[0]), poles[0]],
    [poles[0], poles[1]],
    [poles[1], poles[1] * 2 - poles[0]],
  ] as const
  const sagAt = (x: number, from: number, to: number) => {
    const k = ((x - from) / (to - from)) * 2 - 1
    return wireY + (1 - k * k) * Math.min(34, (to - from) * 0.12)
  }

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      scroll(out, clouds, cloudTop, t * 0.7)
      paintFlash(out, lightning(t, storm) * 0.22, hex('#ffe6ee'), horizon)
      overlay(out, city)
      for (const [from, to] of spans) {
        const sway = Math.sin(t * 0.5 + from) * 1.1
        const droop = (x: number) => {
          const k = (x - from) / (to - from)
          return sagAt(x, from, to) + sway * Math.sin(k * Math.PI)
        }
        for (let x = Math.max(0, from); x < Math.min(w, to); x++) rect(out, x, droop(x), 1, 1, ROOF)
        const bulbs = 12
        for (let i = 1; i < bulbs; i++) {
          const x = Math.round(from + ((to - from) * i) / bulbs)
          if (x < -8 || x > w + 8) continue
          const y = Math.round(droop(x))
          glow(out, x + 0.5, y + 4, 12, 12, BULB, 0.5)
          rect(out, x, y + 1, 1, 1, ROOF)
          rect(out, x - 1, y + 2, 3, 3, BULB)
          rect(out, x, y + 5, 1, 1, BULB)
        }
      }
      paintRain(out, t, Math.max(rain, storm), hex('#ffdcd0'))
    },
  }
}
