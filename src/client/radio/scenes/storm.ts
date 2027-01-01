/** Tormenta: a lighthouse holding its ground while the sky rolls over. */
import {
  clamp,
  createPixels,
  disc,
  dither,
  dot,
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
  scroll,
  terrain,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'

const BEAM = hex('#ffedb8')
const ROCK = hex('#0a1116')
const ROCK_EDGE = hex('#22333a')
const TOWER_LIGHT = hex('#c8c5b0')
const TOWER = hex('#99a098')
const TOWER_SHADE = hex('#5d6b6b')
const BAND = [hex('#a1504a'), hex('#7d3d3c'), hex('#4f2b30')] as const
const IRON = hex('#141d22')

const cloudStrip = (
  w: number,
  h: number,
  seed: number,
  scale: number,
  cover: number,
  tones: readonly [string, string, string],
): Pixels => {
  const period = Math.max(4, Math.round((w * 1.4) / scale))
  const strip = createPixels(period * scale, h)
  const colors = tones.map(hex)
  for (let y = 0; y < h; y++) {
    const v = y / h
    const density = cover - v ** 2.4 * 0.95
    for (let x = 0; x < strip.w; x++) {
      const n =
        noise(x / scale, y / (scale * 0.42), seed, period) * 0.58 +
        noise((x * 2) / scale, (y * 2) / (scale * 0.42), seed + 1, period * 2) * 0.28 +
        noise((x * 4) / scale, (y * 4) / (scale * 0.42), seed + 2, period * 4) * 0.14
      const body = n + density - 1 + (dither(x, y) - 0.5) * 0.03
      if (body <= 0) continue
      strip.data[y * strip.w + x] = colors[body > 0.17 ? 0 : body > 0.06 ? 1 : 2]!
    }
  }
  return strip
}

export const createStorm: SceneFactory = (w, h) => {
  const horizon = Math.round(h * 0.68)
  const lx = Math.round(w * 0.62)
  const ground = horizon - 12
  const lampY = ground - 92

  const sky = createPixels(w, h)
  gradient(sky, 0, horizon, ['#111b22', '#1b2a32', '#2a3e46', '#40575c', '#647b78'], 14)
  const far = cloudStrip(w, Math.round(horizon * 0.86), 41, 58, 1.02, ['#1f2f37', '#2a3d45', '#375058'])
  const near = cloudStrip(w, Math.round(horizon * 0.56), 7, 84, 0.98, ['#121c23', '#19262e', '#23343c'])

  const front = createPixels(w, h)
  // Rock
  terrain(
    front,
    (x) => {
      const d = Math.abs(x - lx - 6)
      const rise = 15 * (1 - clamp(d / 66) ** 2.2)
      return d > 66 ? h : horizon + 9 - rise - noise(x / 7, 0, 9) * 7 * (1 - (d / 66) ** 2) - (d < 24 ? 3 : 0)
    },
    horizon + 9,
    (x, y, top) => (y === top || (y < top + 3 && noise(x / 3, y, 4) > 0.62) ? ROCK_EDGE : ROCK),
  )
  rect(front, lx - 13, ground - 1, 28, 6, ROCK)
  // Keeper's cottage
  rect(front, lx + 14, ground - 9, 24, 12, TOWER_SHADE)
  for (let i = 0; i < 6; i++) rect(front, lx + 12 + i, ground - 10 - i, 28 - i * 2, 1, IRON)
  rect(front, lx + 24, ground - 6, 5, 5, hex('#ffcf85'))
  // Tower
  for (let y = lampY + 7; y < ground + 2; y++) {
    const k = (y - lampY) / (ground - lampY)
    const half = 5 + k * 4.4
    const band = k > 0.26 && k < 0.44 ? true : k > 0.62 && k < 0.8
    const tones = band ? BAND : ([TOWER_LIGHT, TOWER, TOWER_SHADE] as const)
    for (let x = Math.round(lx - half); x <= Math.round(lx + half); x++) {
      const side = (x - lx) / half + (dither(x, y) - 0.5) * 0.24
      dot(front, x, y, side < -0.3 ? tones[0] : side < 0.35 ? tones[1] : tones[2])
    }
  }
  rect(front, lx - 1, ground - 38, 3, 5, IRON)
  rect(front, lx - 2, ground - 6, 5, 8, IRON)
  // Gallery and lantern room
  rect(front, lx - 9, lampY + 6, 19, 2, IRON)
  rect(front, lx - 8, lampY + 2, 17, 1, IRON)
  for (let x = -8; x <= 8; x += 4) rect(front, lx + x, lampY + 2, 1, 4, IRON)
  rect(front, lx - 4, lampY - 4, 9, 10, hex('#ffe7a6'))
  rect(front, lx - 4, lampY - 4, 1, 10, IRON)
  rect(front, lx + 4, lampY - 4, 1, 10, IRON)
  rect(front, lx - 6, lampY - 5, 13, 1, IRON)
  rect(front, lx - 5, lampY - 7, 11, 2, BAND[2])
  rect(front, lx - 3, lampY - 9, 7, 2, BAND[2])
  rect(front, lx, lampY - 13, 1, 4, IRON)

  const seaTop = hex('#3d5557')
  const seaBottom = hex('#091015')
  const crest = hex('#7f9893')

  const paintSea = (out: Pixels, t: number) => {
    const depth = h - horizon
    for (let y = horizon; y < h; y++) {
      const k = (y - horizon) / depth
      const base = mix(seaTop, seaBottom, Math.floor(clamp(k * 1.25) ** 0.7 * 12) / 12)
      out.data.fill(base, y * w, (y + 1) * w)
    }
    // Crests: thin broken lines that spread apart and lengthen towards the viewer.
    for (let row = 0; row < 24; row++) {
      const k = (row / 24) ** 1.7
      const y = horizon + 1 + k * depth
      const size = 7 + k * 34
      const drift = t * (0.16 + (row % 3) * 0.05) * (row % 2 === 0 ? 1 : -1)
      for (let x = 0; x < w; x++) {
        const n = noise(x / size + drift + row * 7.3, row, 51)
        if (n < 0.52) continue
        const lift = Math.sin(x / (size * 0.9) + row * 2.1 + t * 0.6) * (0.4 + k * 2.2)
        if (n > 0.62) tint(out, x, y + lift, crest, 0.42 * (1 - k * 0.7))
        tint(out, x, y + lift + 1, seaBottom, 0.4)
      }
    }
  }

  const paintBeam = (out: Pixels, t: number) => {
    const angle = (t / 16) * Math.PI * 2 + 0.7
    const side = Math.cos(angle)
    const facing = Math.max(0, Math.sin(angle))
    const reach = Math.abs(side) * w * 0.85
    const dir = Math.sign(side)
    for (let d = 5; d < reach; d++) {
      const x = lx + d * dir
      if (x < 0 || x >= w) break
      const spread = 2 + d * 0.085
      const strength = 0.3 * (1 - d / reach) * (0.35 + Math.abs(side) * 0.65)
      for (let dy = -Math.ceil(spread); dy <= spread; dy++) {
        const y = lampY + 1 + dy
        if (y < 0 || y >= horizon) continue
        const edge = 1 - Math.abs(dy) / spread
        const level = Math.floor(edge * 3 + dither(x, y)) / 3
        const i = y * w + x
        out.data[i] = mix(out.data[i]!, BEAM, strength * clamp(0.35 + level))
      }
    }
    glow(out, lx, lampY + 1, 22 + facing * 20, 22 + facing * 20, BEAM, 0.45 + facing * 0.25, 0, horizon)
  }

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      scroll(out, far, 0, t * 1.4)
      paintFlash(out, lightning(t, Math.max(0.4, storm)) * 0.3, hex('#cfe0e4'), horizon)
      scroll(out, near, 0, t * 2.6 + 90)
      paintBeam(out, t)
      paintSea(out, t)
      overlay(out, front)
      disc(out, lx, lampY + 1, 2, hex('#fffbe8'))
      // Foam where the swell meets the rock
      for (let x = lx - 58; x < lx + 70; x++) {
        const foam = noise(x / 5 + Math.sin(t * 0.6) * 0.8, t * 0.35, 12)
        if (foam > 0.55) dot(out, x, horizon + 8 + Math.round(noise(x / 9, t * 0.3, 3) * 2), crest)
      }
      paintRain(out, t, Math.max(0.55, rain, storm), hex('#b4c8c8'), h, 0.3)
    },
  }
}
