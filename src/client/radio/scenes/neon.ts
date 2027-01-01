/** Neón: a rooftop over a city where the traffic flies and the adverts swim. */
import {
  clamp,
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
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintStanding, type Figure } from './figures.ts'
import { ellipse, line, poly } from './shapes.ts'

const CYAN = hex('#4af0e8')
const PINK = hex('#ff4fa0')
const VIOLET = hex('#9a6bff')
const AMBER = hex('#ffc065')
const NEAR = hex('#140e30')
const INK = hex('#0a0720')

const DREAMER: Figure = { skin: hex('#c98a68'), hair: hex('#2fa8b0'), top: hex('#39336c'), trousers: hex('#1d1740'), shoes: hex('#ff4fa0'), style: 'long', headphones: true }

/** An alphabet nobody can read. */
const paintGlyph = (p: Pixels, x: number, y: number, size: number, seed: number, color: Color) => {
  const rng = createRng(seed)
  for (let i = 0; i < 3; i++) {
    const at = Math.floor(rng() * size)
    if (rng() < 0.5) rect(p, x, y + at, size, 1, color)
    else rect(p, x + at, y, 1, size, color)
  }
  rect(p, x + Math.floor(rng() * (size - 2)), y + Math.floor(rng() * (size - 2)), 2, 2, color)
  if (rng() < 0.6) rect(p, x, y, 1, size, color)
}

interface Sign {
  x: number
  y: number
  w: number
  h: number
  color: Color
  phase: number
}

const paintSign = (p: Pixels, { x, y, w, h, color }: Sign) => {
  rect(p, x, y, w, h, INK)
  rect(p, x, y, w, 1, color)
  rect(p, x, y + h - 1, w, 1, color)
  rect(p, x, y, 1, h, color)
  rect(p, x + w - 1, y, 1, h, color)
  const size = Math.min(w, h) - 6
  const light = mix(color, hex('#ffffff'), 0.5)
  if (h > w) for (let i = 0; y + 3 + (i + 1) * (size + 3) < y + h; i++) paintGlyph(p, x + 3, y + 4 + i * (size + 3), size, x + i * 13, light)
  else for (let i = 0; x + 3 + (i + 1) * (size + 3) < x + w; i++) paintGlyph(p, x + 4 + i * (size + 3), y + 3, size, y + i * 13, light)
}

/** A koi made of light, as long as a street. It is drawn on `film` and then projected on the air. */
const paintKoi = (out: Pixels, film: Pixels, cx: number, cy: number, rx: number, ry: number, t: number) => {
  film.data.fill(0)
  const spine = Array.from({ length: 44 }, (_, i) => {
    const a = t * 0.11 - i * 0.026
    const wave = Math.sin(t * 1.7 - i * 0.17) * (i / 44) * 6
    return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a * 2) * ry + wave }
  })
  const normal = (i: number) => {
    const ahead = spine[Math.max(0, i - 1)]!
    const behind = spine[Math.min(spine.length - 1, i + 1)]!
    const length = Math.hypot(ahead.x - behind.x, ahead.y - behind.y) || 1
    return { fx: (ahead.x - behind.x) / length, fy: (ahead.y - behind.y) / length }
  }
  const girth = (i: number) => {
    const k = i / (spine.length - 1)
    return k < 0.18 ? 6 + Math.sqrt(k / 0.18) * 8 : 14 - ((k - 0.18) / 0.82) ** 0.8 * 11
  }
  // Veils: the tail in three pieces and a pair of fins
  const veil = (i: number, side: number, out1: number, back1: number, out2: number, back2: number) => {
    const { x, y } = spine[i]!
    const { fx, fy } = normal(i)
    const sway = Math.sin(t * 1.4 + i) * 2.5
    const at = (o: number, k: number) => [x - fy * side * o - fx * k, y + fx * side * o - fy * k + sway * (k / 20)] as const
    poly(film, [at(0, -3), at(out1, back1), at(out2, back2), at(0, 6)], hex('#9ff8f0'))
  }
  for (const side of [-1, 1]) {
    veil(41, side, 19, 24, 7, 30)
    veil(13, side, 28, 10, 19, 22)
    veil(28, side, 15, 9, 9, 15)
  }
  for (let i = spine.length - 1; i >= 0; i--) ellipse(film, spine[i]!.x, spine[i]!.y, girth(i) + 1, girth(i) + 1, hex('#e6fffc'))
  for (let i = spine.length - 1; i >= 0; i--) {
    const patch = noise(i / 5, 3, 21) > 0.52
    ellipse(film, spine[i]!.x, spine[i]!.y, girth(i) - 0.6, girth(i) - 0.6, patch ? PINK : CYAN)
  }
  const face = spine[1]!
  const { fx, fy } = normal(2)
  for (const side of [-1, 1]) {
    rect(film, face.x - fy * side * 3.4 - 1, face.y + fx * side * 3.4 - 1, 2, 2, INK)
    // Whiskers
    line(film, face.x + fx * 4 - fy * side * 2, face.y + fy * 4 + fx * side * 2, face.x + fx * 10 - fy * side * 6, face.y + fy * 10 + fx * side * 6, 1, hex('#e6fffc'))
  }
  // Scan lines, and a band that rolls over the projection
  for (let y = 0; y < film.h; y++) {
    const level = (y % 3 === 0 ? 0.34 : 0.6) + ((y + Math.floor(t * 9)) % 52 < 4 ? 0.2 : 0)
    for (let x = 0, i = y * film.w; x < film.w; x++, i++) if (film.data[i] !== 0) out.data[i] = mix(out.data[i]!, film.data[i]!, level)
  }
  glow(out, spine[20]!.x, spine[20]!.y, 80, 46, CYAN, 0.2)
}

const paintCar = (out: Pixels, x: number, y: number, size: number, way: 1 | -1, t: number) => {
  const color = size > 1 ? hex('#3a3270') : hex('#4a3a86')
  const s = size
  const wy = y + Math.round(Math.sin(t * 0.9 + x * 0.01) * 1.2)
  if (s >= 2) {
    glow(out, x + way * 24, wy + 1, 26, 8, hex('#fff2c8'), 0.3)
    poly(out, [[x - 15, wy - 1], [x - 9, wy - 3], [x - 4, wy - 8], [x + 5, wy - 8], [x + 11, wy - 3], [x + 16, wy], [x + 15, wy + 4], [x - 15, wy + 4]], color)
    poly(out, [[x - 3, wy - 6], [x + 4, wy - 6], [x + 8, wy - 3], [x - 6, wy - 3]], hex('#8fdcf0'))
    rect(out, x - 15, wy + 1, 31, 1, hex('#6a5cb0'))
    for (const dx of [-10, 8]) {
      rect(out, x + dx - 3, wy + 4, 7, 2, INK)
      rect(out, x + dx - 2, wy + 6, 5, 1, CYAN)
      glow(out, x + dx, wy + 7, 6, 5, CYAN, 0.6)
    }
    rect(out, x + way * 15, wy, 2, 2, hex('#fff6dc'))
    rect(out, x - way * 15, wy, 2, 2, PINK)
    return
  }
  rect(out, x - 3, wy, 7, 2, color)
  rect(out, x - 1, wy - 1, 3, 1, color)
  rect(out, x + way * 4, wy, 1, 1, hex('#fff6dc'))
  rect(out, x - way * 4, wy, 1, 1, PINK)
  for (let k = 1; k < 7; k++) tint(out, x - way * (4 + k), wy, PINK, 0.4 * (1 - k / 7))
}

export const createNeon: SceneFactory = (w, h) => {
  const roof = Math.round(h * 0.79)
  const cx = Math.round(w / 2)
  const street = Math.round(Math.min(w * 0.3, 112))

  const sky = createPixels(w, h)
  gradient(sky, 0, roof, ['#0e0a30', '#231253', '#4d1f7c', '#98307f', '#e05a86', '#ff9a8c'], 20)
  glow(sky, cx, roof - 24, 190, 120, hex('#ffb08a'), 0.5)

  const far = createPixels(w, h)
  const rng = createRng(61)
  const tower = (p: Pixels, x: number, width: number, height: number, body: Color, edge: Color, lit: number, lights: readonly Color[]) => {
    const top = roof - height
    rect(p, x, top, width, height, body)
    rect(p, x, top, 1, height, edge)
    rect(p, x, top, width, 1, edge)
    const crown = rng()
    if (crown < 0.3) rect(p, x + width / 2, top - 14, 1, 14, body)
    else if (crown < 0.55) poly(p, [[x, top], [x + width / 2, top - width * 0.6], [x + width, top]], body)
    else if (crown < 0.75) rect(p, x + width * 0.25, top - 6, width * 0.5, 6, body)
    for (let y = top + 4; y < roof; y += 4) {
      const line = rng() < 0.05
      for (let wx = x + 3; wx < x + width - 2; wx += 3) if (line || rng() < lit) rect(p, wx, y, 2, 1, lights[Math.floor(rng() * lights.length)]!)
    }
  }
  for (let x = -6; x < w; ) {
    const width = 16 + rng() * 18
    tower(far, Math.round(x), Math.round(width), Math.round(h * (0.16 + rng() * 0.26)), hex('#6a2c7e'), hex('#8f3f8c'), 0.2, [hex('#ffb08a'), hex('#d06a9a')])
    x += width + rng() * 4
  }
  const mid = createPixels(w, h)
  for (let x = -10; x < w; ) {
    const width = 22 + rng() * 24
    const away = Math.abs(x + width / 2 - cx) / (w / 2)
    tower(mid, Math.round(x), Math.round(width), Math.round(h * (0.1 + away * 0.3 + rng() * 0.2)), hex('#34205f'), hex('#5a3488'), 0.24, [hex('#ff9fb0'), CYAN, AMBER].map((c) => mix(c, hex('#34205f'), 0.35)))
    x += width + 5 + rng() * 12
  }

  // The two big ones frame the street
  const near = createPixels(w, h)
  const left = cx - street
  const right = cx + street
  for (const side of [-1, 1]) {
    const edge = side === -1 ? left : right
    const top = Math.round(h * (side === -1 ? 0.09 : 0.2))
    const from = side === -1 ? 0 : edge
    const width = side === -1 ? edge : w - edge
    rect(near, from, top, width, roof - top, NEAR)
    rect(near, side === -1 ? edge - 1 : edge, top, 1, roof - top, hex('#4a2f86'))
    rect(near, from, top, width, 1, hex('#4a2f86'))
    rect(near, side === -1 ? edge - 20 : edge + 8, top - 12, 12, 12, NEAR)
    rect(near, side === -1 ? edge - 14 : edge + 14, top - 30, 1, 20, NEAR)
    for (let y = top + 8; y < roof - 6; y += 11) {
      rect(near, from, y + 8, width, 1, hex('#211746'))
      for (let i = 0; i < width / 9; i++) {
        const x = side === -1 ? edge - 9 - i * 9 : edge + 3 + i * 9
        if (rng() > 0.34) continue
        const color = [hex('#ffb070'), hex('#5ad8e0'), hex('#c06ae0'), hex('#4a3a80')][Math.floor(rng() * 4)]!
        rect(near, x, y, 6, 6, mix(color, NEAR, 0.3))
        rect(near, x, y, 6, 1, color)
        if (rng() < 0.3) rect(near, x + 2, y + 2, 2, 4, NEAR)
      }
    }
    // Pipes and cooling units
    for (let y = top + 30; y < roof - 20; y += 44) {
      const x = side === -1 ? edge - 1 : edge - 8
      rect(near, x, y, 9, 8, hex('#2a1f52'))
      rect(near, x, y, 9, 1, hex('#5a4490'))
      disc(near, x + 4, y + 4, 2, INK)
    }
  }
  const signs: Sign[] = [
    { x: left - 4, y: Math.round(h * 0.25), w: 15, h: 62, color: PINK, phase: 0 },
    { x: right - 10, y: Math.round(h * 0.36), w: 13, h: 46, color: CYAN, phase: 3 },
    { x: left - 52, y: Math.round(h * 0.5), w: 40, h: 14, color: AMBER, phase: 7 },
    { x: right + 12, y: Math.round(h * 0.29), w: 46, h: 15, color: VIOLET, phase: 11 },
    { x: left - 92, y: Math.round(h * 0.2), w: 14, h: 50, color: CYAN, phase: 5 },
    { x: right + 76, y: Math.round(h * 0.42), w: 14, h: 44, color: PINK, phase: 9 },
  ]
  for (const sign of signs) glow(near, sign.x + sign.w / 2, sign.y + sign.h / 2, sign.w + 18, sign.h * 0.7 + 14, sign.color, 0.45)
  for (const sign of signs) paintSign(near, sign)

  // ── The roof ──
  const deck = createPixels(w, h)
  for (let y = roof; y < h; y++) for (let x = 0; x < w; x++) deck.data[y * w + x] = (y - roof) / (h - roof) > dither(x, y) ? INK : hex('#1d1640')
  const railY = roof - 30
  const rail = createPixels(w, h)
  rect(rail, 0, railY, w, 3, hex('#2a2058'))
  rect(rail, 0, railY, w, 1, hex('#8a5cc0'))
  rect(rail, 0, roof - 5, w, 2, hex('#2a2058'))
  for (let x = cx % 9; x < w; x += 9) rect(rail, x, railY + 3, 1, 23, hex('#2a2058'))
  for (let x = cx % 72; x < w; x += 72) rect(rail, x - 1, railY - 2, 3, 32, hex('#33286a'))
  rect(rail, 0, roof - 1, w, 2, hex('#33286a'))
  // A string of little lights along the handrail
  const bulbs = Array.from({ length: Math.ceil(w / 12) }, (_, i) => ({ x: i * 12 + 4, y: railY + 5 + Math.round(Math.sin(((i % 6) / 6) * Math.PI) * 4) }))

  const film = createPixels(w, roof)
  const person = cx - Math.round(Math.min(w * 0.12, 46))
  const ground = roof + 6
  const props = createPixels(w, h)
  const pot = cx + Math.round(Math.min(w * 0.3, 96))
  // Crate with a flask, and a plant in a tin
  rect(props, pot - 14, ground - 17, 30, 18, hex('#2c2258'))
  for (const dy of [17, 11, 5]) rect(props, pot - 14, ground - dy, 30, 1, hex('#54409a'))
  rect(props, pot - 8, ground - 27, 6, 10, CYAN)
  rect(props, pot - 8, ground - 27, 2, 10, hex('#c8fffa'))
  rect(props, pot - 7, ground - 29, 4, 2, hex('#54409a'))
  rect(props, pot + 4, ground - 25, 9, 8, hex('#a83a6a'))
  for (let i = -3; i <= 3; i++) line(props, pot + 8, ground - 25, pot + 8 + i * 4, ground - 40 + Math.abs(i) * 4, 2, i % 2 === 0 ? hex('#2f8a7a') : hex('#54c0a0'))

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      paintFlash(out, lightning(t, storm) * 0.26, hex('#e8d8ff'), roof)
      overlay(out, far)
      for (let lane = 0; lane < 3; lane++) {
        const way = lane % 2 === 0 ? 1 : -1
        const y = Math.round(h * (0.34 + lane * 0.1))
        const span = w + 40
        for (let i = 0; i < 7; i++) {
          const x = ((((t * (11 + lane * 4) * way + i * (span / 7) + noise(i, lane, 4) * 30) % span) + span) % span) - 20
          paintCar(out, Math.round(x), y, 1, way, t)
        }
      }
      overlay(out, mid)
      paintKoi(out, film, cx, h * 0.36, street * 0.72, h * 0.11, t)
      for (const [i, [height, speed]] of ([[0.47, 21], [0.58, -17]] as const).entries()) {
        const span = w + 260
        const x = ((((t * speed + i * 190 + w * 0.6) % span) + span) % span) - 130
        paintCar(out, Math.round(x), Math.round(h * height), 2, speed > 0 ? 1 : -1, t)
      }
      overlay(out, near)
      // Signs breathe, and one of them has a bad contact
      signs.forEach(({ x, y, w: sw, h: sh, color, phase }, i) => {
        if (i === 2 && (t + phase) % 11 < 0.4) for (let dy = 1; dy < sh - 1; dy++) for (let dx = 1; dx < sw - 1; dx++) tint(out, x + dx, y + dy, INK, 0.6)
        else glow(out, x + sw / 2, y + sh / 2, sw, sh * 0.6, color, 0.12 + Math.sin(t * 0.7 + phase) * 0.06)
      })
      // Mist at street level
      for (let y = roof - 46; y < roof; y++) {
        const k = (y - roof + 46) / 46
        for (let x = 0; x < w; x++) if (noise(x / 44 + t * 0.07, y / 15, 73) * k > 0.34 + dither(x, y) * 0.24) tint(out, x, y, hex('#ff8fb0'), 0.24)
      }
      overlay(out, deck)
      overlay(out, rail)
      bulbs.forEach(({ x, y }, i) => {
        const color = [PINK, AMBER, CYAN][i % 3]!
        glow(out, x, y, 6, 6, color, 0.5)
        rect(out, x, y, 2, 2, mix(color, hex('#ffffff'), 0.5))
      })
      overlay(out, props)
      paintStanding(out, person, ground, DREAMER, {
        back: true,
        rim: PINK,
        nod: Math.sin(t * 2.2) > 0.6 ? 1 : 0,
        hands: [[-20, 18], [20, 18]],
      })
      // A lit logo on the jacket
      disc(out, person, ground - 51, 4, PINK)
      disc(out, person, ground - 51, 2, DREAMER.top)
      glow(out, person, ground - 51, 11, 11, PINK, 0.4 + Math.sin(t * 1.2) * 0.1)
      reflect(out, ground + 1, t, hex('#0d0824'), { near: 0.5, far: 0.95, sway: 1 })
      for (let y = ground + 2; y < h; y += 2) {
        for (let x = 0; x < w; x++) if (noise(x / 24, y / 3, 38) > 0.66) tint(out, x, y, clamp(x / w) < 0.5 ? PINK : CYAN, 0.13 * (1 - (y - ground) / (h - ground)))
      }
      paintRain(out, t, weather, hex('#dcd0ff'))
    },
  }
}
