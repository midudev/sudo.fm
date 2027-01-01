/** Autopista: driving into a sunset that never ends. */
import {
  clamp,
  createPixels,
  createStars,
  dither,
  dot,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  noise,
  paintFlash,
  paintRain,
  paintStars,
  overlay,
  rect,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { skyline } from './props.ts'
import { ellipse, poly } from './shapes.ts'

const PINK = hex('#ff4f9a')
const CYAN = hex('#48d7e8')
const DARK = hex('#150a2b')
const RED = hex('#ff3b4e')

const paintPalm = (out: Pixels, x: number, base: number, size: number, lean: number, color: Color, rim: Color) => {
  const tx = x + lean * size * 0.16
  const ty = base - size
  for (let i = 0; i <= size; i++) {
    const k = i / size
    const thick = Math.max(1, size * 0.045 * (1.25 - k * 0.5))
    const px = x + lean * size * 0.16 * k * k
    rect(out, px - thick / 2, base - i, thick, 1, color)
    if (size > 34) rect(out, px - (lean * thick) / 2, base - i, 1, 1, rim)
  }
  for (const [angle, length] of [[-2.9, 1], [-2.3, 0.95], [-1.75, 0.7], [-1.35, 0.7], [-0.8, 0.95], [-0.2, 1], [0.35, 0.7], [2.75, 0.7]] as const) {
    const reach = size * 0.36 * length
    for (let i = 0; i < reach; i++) {
      const k = i / reach
      const fx = tx + Math.cos(angle) * i
      const fy = ty + Math.sin(angle) * i * 0.75 + k * k * size * 0.17
      rect(out, fx, fy, Math.max(1, size / 60), Math.max(1, Math.sin(Math.min(1, k * 1.2) * Math.PI) * size * 0.06 + 1), color)
    }
  }
}

/** Seen from behind, always at the same distance. */
const paintCar = (out: Pixels, x: number, y: number, t: number) => {
  const body = hex('#4a2a78')
  const edge = hex('#b06ac0')
  // Shadow and the glow of its own lights on the asphalt
  ellipse(out, x, y + 1, 37, 2, hex('#07030f'))
  for (let dy = 2; dy < 15; dy++) {
    for (const side of [-1, 1]) {
      for (let dx = -12; dx <= 12; dx++) if ((1 - dy / 15) * (1 - Math.abs(dx) / 13) > dither(x + dx, y + dy)) tint(out, x + side * 23 + dx, y + dy, RED, 0.5)
    }
  }
  for (const side of [-1, 1]) rect(out, x + side * 27 - 5, y - 7, 11, 8, hex('#0a0612'))
  // Roof and rear window, with the sky in it
  poly(out, [[x - 24, y - 20], [x - 16, y - 32], [x + 17, y - 32], [x + 25, y - 20]], body)
  rect(out, x - 15, y - 32, 31, 1, hex('#ff9a8a'))
  poly(out, [[x - 20, y - 20], [x - 14, y - 30], [x + 15, y - 30], [x + 21, y - 20]], hex('#3a1d5c'))
  for (let i = 0; i < 9; i++) rect(out, x - 14 - i * 0.6, y - 29 + i, 29 + i * 1.2, 1, mix(hex('#4b2470'), hex('#e0567e'), i / 11))
  for (const dx of [-9, 7]) rect(out, x + dx, y - 25, 4, 5, hex('#1b0f33'))
  // Wide and low
  poly(out, [[x - 35, y - 17], [x - 27, y - 21], [x + 28, y - 21], [x + 36, y - 17], [x + 36, y - 5], [x + 33, y - 2], [x - 32, y - 2], [x - 35, y - 5]], body)
  rect(out, x - 27, y - 21, 55, 1, edge)
  rect(out, x - 35, y - 17, 72, 1, edge)
  rect(out, x - 38, y - 24, 77, 2, hex('#2a1650'))
  rect(out, x - 38, y - 24, 77, 1, edge)
  for (const side of [-1, 1]) rect(out, x + side * 31 - 1, y - 22, 2, 3, hex('#160b2c'))
  rect(out, x - 32, y - 14, 65, 6, hex('#0f0720'))
  for (const side of [-1, 1]) {
    const from = side === -1 ? x - 31 : x + 12
    rect(out, from, y - 13, 20, 4, RED)
    rect(out, from, y - 13, 20, 1, hex('#ff9a8f'))
    for (let i = 4; i < 20; i += 5) rect(out, from + i, y - 13, 1, 4, hex('#8a1a3a'))
  }
  glow(out, x - 21, y - 11, 24, 12, RED, 0.3)
  glow(out, x + 22, y - 11, 24, 12, RED, 0.3)
  // Plate: FM
  rect(out, x - 7, y - 13, 15, 7, hex('#f2e8ff'))
  for (const [gx, rows] of [[-4, ['###', '#..', '##.', '#..', '#..']], [1, ['#.#', '###', '###', '#.#', '#.#']]] as const) {
    rows.forEach((row, dy) => {
      for (let i = 0; i < 3; i++) if (row[i] === '#') dot(out, x + gx + i, y - 12 + dy, hex('#3a1d5c'))
    })
  }
  rect(out, x - 26, y - 3, 53, 2, hex('#0a0612'))
  for (const side of [-1, 1]) {
    rect(out, x + side * 15 - 2, y - 2, 4, 2, hex('#8a86a0'))
    if (Math.sin(t * 9 + side) > 0.2) tint(out, x + side * 15, y + 1, hex('#cfc4e6'), 0.3)
  }
}

export const createRoad: SceneFactory = (w, h) => {
  const size = Math.min(w, h)
  const horizon = Math.round(h * 0.55)
  const cx = Math.round(w / 2)
  const sunR = Math.round(size * 0.235)
  const sunY = horizon - Math.round(sunR * 0.62)

  const back = createPixels(w, h)
  gradient(back, 0, horizon, ['#0c0726', '#210d45', '#4d1766', '#93287d', '#e04e7f', '#ff9470'], 22)
  glow(back, cx, sunY, sunR * 2.5, sunR * 2.1, hex('#ff6f8a'), 0.5)
  const stars = createStars(w, Math.round(horizon * 0.62), 41, 1.2)

  const front = createPixels(w, h)
  const city = createPixels(w, h)
  skyline(city, { seed: 63, base: horizon, min: 7, max: size * 0.075, color: hex('#3d1560'), light: hex('#ff9ac0'), lit: 0.12 })
  // Mountains drawn with light: a dark body and neon facets
  const ridge = (x: number) => {
    const away = Math.abs(x - cx) / (w / 2)
    return horizon - clamp((away - 0.3) / 0.5) * (noise(x / 27, 0, 12) * 0.75 + noise(x / 9, 0, 13) * 0.25) * size * 0.34
  }
  terrain(city, ridge, horizon, (x, y, top) => {
    if (y < top + 1) return CYAN
    const lattice = (Math.round(x + (y - top) * 0.6) % 11 === 0 || Math.round(x - (y - top) * 0.6 + 660) % 11 === 0) && dither(x, y) > 0.3
    return lattice ? hex('#2f5a9a') : mix(hex('#2a1050'), hex('#1a0a38'), clamp((y - top) / 30))
  })
  for (let i = 0; i < w; i++) if (ridge(i) < horizon - 2) front.data[horizon * w + i] = CYAN

  const roadHalf = (y: number) => 3 + (y - horizon) * Math.min(1.05, (w * 0.36) / (h - horizon))
  const DEPTH = (h - horizon) * 1.05

  // Ground without the parts that move: fields, the lines that go away from us, asphalt and its edges
  const ground = createPixels(w, h)
  const rows = Array.from({ length: h - horizon }, (_, i) => {
    const near = i / (h - horizon)
    const half = roadHalf(horizon + i)
    const spread = (i * 62) / (h - horizon) + 1.6
    return { near, half, spread, z: DEPTH / (i + 1.2), deep: (i + 1.2) ** 2 / DEPTH, dim: 1 - near * 0.72, neon: mix(PINK, hex('#8a2fb0'), near) }
  })
  rows.forEach(({ near, half, spread, dim, neon }, i) => {
    const y = horizon + i
    for (let x = 0; x < w; x++) {
      const away = Math.abs(x - cx + 0.5)
      if (away > half) {
        const cell = Math.round((away - half) / spread)
        // Lines that lie down need more pixels per row to stay in one piece
        const slope = (cell * 62) / (h - horizon) + 1
        const on = Math.abs(away - half - cell * spread) < Math.max(0.55, slope / 2)
        const field = mix(hex('#3a1060'), hex('#0c0620'), clamp(near * 1.5))
        dot(ground, x, y, on ? mix(field, neon, clamp(spread / 7) * 0.62 * dim * clamp(1.5 - slope / 7, 0.35, 1)) : field)
      } else {
        const asphalt = mix(hex('#2a1246'), hex('#0a0518'), clamp(near * 1.7 + dither(x, y) * 0.08))
        dot(ground, x, y, half - away < 1 + near * 2.2 ? mix(asphalt, CYAN, 0.85 * dim) : asphalt)
      }
    }
  })

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, hex('#ffe6fa'))
      paintFlash(out, lightning(t, storm) * 0.24, hex('#f4d9ff'), horizon)

      // The sun, cut by bands that sink very slowly
      for (let dy = -sunR; dy <= sunR; dy++) {
        const y = sunY + dy
        if (y >= horizon) break
        const k = (dy + sunR) / (sunR * 2)
        const band = ((k * 10 - t * 0.12) % 1 + 1) % 1
        if (k > 0.36 && band < (k - 0.28) * 1.05) continue
        const half = Math.round(Math.sqrt((sunR + 0.4) ** 2 - dy * dy))
        for (let x = cx - half; x <= cx + half; x++) {
          const step = Math.floor(k * 9 + dither(x, y)) / 9
          dot(out, x, y, step < 0.5 ? mix(hex('#ffe98a'), hex('#ffa25a'), step * 2) : mix(hex('#ffa25a'), hex('#ff4f8f'), step * 2 - 1))
        }
      }
      overlay(out, city)

      // A neon grid that comes towards us
      overlay(out, ground)
      rows.forEach(({ near, half, z, deep, dim, neon }, i) => {
        const y = horizon + i
        const at = (z * 1.5 + t * 0.85) % 1
        // Lines thinner than a pixel fade instead of flickering
        const across = Math.min(at, 1 - at) < 0.75 / deep ? Math.min(1, deep / 3.4) * 0.75 * dim : 0
        const edge = Math.ceil(half)
        if (across > 0) {
          for (let x = 0; x < cx - edge; x++) tint(out, x, y, neon, across)
          for (let x = cx + edge; x < w; x++) tint(out, x, y, neon, across)
        }
        if ((z * 0.75 + t * 0.425) % 1 < 0.45 && deep > 0.9) {
          const thick = Math.max(1, Math.round(near * 4))
          for (let dx = 0; dx < thick; dx++) tint(out, cx - thick / 2 + dx, y, hex('#ffe6fa'), 0.7 * dim)
        }
        // The sun on the asphalt
        if (near < 0.4) for (let x = cx - edge + 2; x < cx + edge - 2; x++) if (noise(x / 6, y * 0.8 + Math.floor(t * 2), 5) > 0.6 + near) tint(out, x, y, hex('#ff7f8a'), 0.36 * (1 - near * 2))
      })
      overlay(out, front)

      // Palm trees pass by on both sides
      const trees = 7
      for (let i = trees - 1; i >= 0; i--) {
        const z = (((i - t * 0.1) % trees) + trees) % trees
        const scale = 1 / (0.42 + z * 0.62)
        if (scale < 0.24) continue
        const y = horizon + (h - horizon) * 0.34 * scale
        const fade = clamp((trees - z) * 0.8) * clamp(z * 3)
        if (fade < 0.4) continue
        for (const side of [-1, 1]) {
          const x = cx + side * (roadHalf(y) + 20 * scale + 6)
          if (x < -60 || x > w + 60) continue
          paintPalm(out, Math.round(x), Math.round(y), Math.round(size * 0.2 * scale), -side, mix(hex('#4d1766'), DARK, clamp(scale)), hex('#b53a86'))
        }
      }

      const sway = Math.sin(t * 0.23) * 5
      paintCar(out, Math.round(cx + sway), Math.round(h * 0.8 + (Math.sin(t * 5.1) > 0.9 ? 1 : 0)), t)
      paintRain(out, t, Math.max(rain, storm), hex('#ffc9ea'))
    },
  }
}
