/** Nave: the lookout of a ship in orbit around a ringed planet, and nothing to do until tomorrow. */
import {
  bakeGlow,
  blit,
  clamp,
  createPixels,
  createRng,
  disc,
  dither,
  dot,
  glow,
  gradient,
  hex,
  mix,
  noise,
  overlay,
  rect,
  reflect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintShadow, paintSide, type Figure } from './figures.ts'
import { paintSteam } from './props.ts'
import { ellipse, line, poly, type Point } from './shapes.ts'

const HULL = hex('#333c60')
const HULL_LIGHT = hex('#6f7cab')
const HULL_DARK = hex('#1c2240')
const INK = hex('#0b0e20')
const AMBER = hex('#ffb870')
const CYAN = hex('#7fe6ea')
const PINK = hex('#ff8fc0')
const SUNLIGHT = hex('#ffdcae')

const PILOT: Figure = {
  skin: hex('#d99a6e'),
  hair: hex('#3a2230'),
  top: hex('#e8804f'),
  trousers: hex('#d9dce8'),
  shoes: hex('#f4f2ee'),
  style: 'bun',
  headphones: true,
}

const TILT = -0.3
/** How open the rings look. */
const OPEN = 0.21

/** From the inside out: where each ring ends and how bright it is. Null is a gap. */
const RINGS: readonly (readonly [end: number, color: Color | null])[] = [
  [1.3, null],
  [1.42, hex('#6b5468')],
  [1.5, hex('#9a7a78')],
  [1.58, hex('#d9b489')],
  [1.66, hex('#f0d3a2')],
  [1.72, hex('#e2bd8c')],
  [1.82, hex('#f7e0b4')],
  [1.88, null],
  [1.97, hex('#c9a382')],
  [2.06, hex('#b38d7a')],
  [2.1, null],
  [2.16, hex('#8f7078')],
]

/** A giant with its rings: whole bands of color, so the edges stay clean. */
const createPlanet = (radius: number): { layer: Pixels; center: number } => {
  const reach = Math.ceil(radius * 2.2)
  const p = createPixels(reach * 2 + 1, reach * 2 + 1)
  const cos = Math.cos(TILT)
  const sin = Math.sin(TILT)
  const outer = RINGS.at(-1)![0]
  const ring = (front: boolean) => {
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const u = x * cos - y * sin
        const v = (x * sin + y * cos) / OPEN
        if (v >= 0 !== front) continue
        const d = Math.sqrt(u * u + v * v) / radius
        if (d >= outer) continue
        const color = RINGS.find(([end]) => d < end)?.[1]
        if (!color) continue
        // The planet keeps the sun off the far side
        const shadow = !front && u > -radius * 0.2 && u < radius * 1.5
        dot(p, x + reach, y + reach, shadow ? mix(color, hex('#120e28'), 0.72) : mix(color, hex('#5a4058'), clamp(u / radius - 1) * 0.4))
      }
    }
  }
  ring(false)
  const bands = ['#f6dcae', '#eec48c', '#dd9f72', '#f0c890', '#c97f68', '#e8b27e', '#f3d3a0', '#b86e68', '#dfa277'].map(hex)
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (x * x + y * y > (radius + 0.3) ** 2) continue
      const nx = x / radius
      const ny = y / radius
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      const lat = nx * sin + ny * cos - nz * 0.16
      const at = (lat + 1.2) * 6.4 + (noise(nx * 2.2 + 5, lat * 5, 6) - 0.5) * 0.7
      const light = clamp((-nx * 0.66 - ny * 0.42 + nz * 0.62) * 1.5 + 0.1)
      const color = bands[Math.floor(at) % bands.length]!
      const level = Math.floor(light * 6 + dither(x + reach, y + reach) * 0.8) / 6
      // The rings draw a thin line across the clouds
      const line = Math.abs(lat + 0.1 - nx * nx * 0.1) < 0.035 ? 0.35 : 0
      dot(p, x + reach, y + reach, mix(hex('#24142f'), mix(color, hex('#4a2a40'), line), level))
    }
  }
  ring(true)
  return { layer: p, center: reach }
}

/** A box with its corners cut off. */
const octagon = (left: number, top: number, right: number, bottom: number, cut: number): Point[] => [
  [left + cut, top],
  [right - cut, top],
  [right, top + cut],
  [right, bottom - cut],
  [right - cut, bottom],
  [left + cut, bottom],
  [left, bottom - cut],
  [left, top + cut],
]

/** It tidies up, and sometimes it stops to look outside. */
const paintRobot = (out: Pixels, x: number, y: number, t: number, way: 1 | -1) => {
  const look = Math.sin(t * 0.4) > 0.2 ? way : 0
  glow(out, x, y + 17, 15, 6, CYAN, 0.6)
  rect(out, x - 5, y + 11, 11, 2, CYAN)
  // Arms
  for (const side of [-1, 1]) {
    line(out, x + side * 9, y + 1, x + side * 13, y + 6 + Math.sin(t * 1.3 + side) * 1.5, 2, hex('#9aa4c8'))
    disc(out, x + side * 13, y + 7 + Math.sin(t * 1.3 + side) * 1.5, 1, AMBER)
  }
  ellipse(out, x, y + 3, 9, 8, hex('#c3cae2'))
  ellipse(out, x - 1, y + 2, 8, 7, hex('#f1f3fb'))
  rect(out, x - 5, y + 7, 10, 1, hex('#aab3d4'))
  // Head, with a screen for a face
  ellipse(out, x, y - 9, 9, 7, hex('#c3cae2'))
  ellipse(out, x - 1, y - 10, 8, 6, hex('#f1f3fb'))
  ellipse(out, x + look, y - 9, 6, 4, hex('#182042'))
  const blink = t % 4.7 < 0.16
  for (const dx of [-3, 2]) rect(out, x + dx + look, y - (blink ? 9 : 11), 2, blink ? 1 : 3, CYAN)
  rect(out, x - 1 + look, y - 7, 3, 1, CYAN)
  rect(out, x, y - 20, 1, 4, hex('#9aa4c8'))
  disc(out, x, y - 21, 1, t % 3 < 0.4 ? hex('#fff0d8') : AMBER)
}

export const createShip: SceneFactory = (w, h) => {
  const size = Math.min(w, h)
  const cx = Math.round(w / 2)
  const floor = Math.round(h * 0.77)
  const half = Math.round(Math.min(w * 0.47, 190))
  const view = { left: cx - half, right: cx + half, top: Math.round(Math.max(h * 0.09, floor - size * 1.25)), bottom: floor - 15 }
  const tall = view.bottom - view.top

  // ── Outside ──
  const space = createPixels(w, h)
  gradient(space, 0, view.bottom, ['#060818', '#0c1030', '#191a4a', '#2a2260'], 14)
  for (let y = 0; y < view.bottom; y++) {
    for (let x = 0; x < w; x++) {
      const axis = (x - cx + 60) * 0.42 + (y - view.top - tall * 0.5) * 0.9
      const off = Math.abs(axis + (noise(x / 60, 0, 2) - 0.5) * 50) / (size * 0.26)
      if (off >= 1) continue
      const cloud = noise(x / 36, y / 28, 14) * 0.65 + noise(x / 12, y / 10, 15) * 0.35
      const level = Math.floor((1 - off) * cloud * 7 + dither(x, y)) / 7
      if (level > 0) tint(space, x, y, mix(hex('#3a62c8'), hex('#b0509c'), clamp(noise(x / 50, y / 50, 16) * 1.8 - 0.4)), level * 0.5)
    }
  }
  const rng = createRng(50)
  const stars = Array.from({ length: Math.round((w * view.bottom) / 480) }, () => ({ x: rng() * w, y: rng() * view.bottom, level: 0.25 + rng() ** 2 * 0.7, big: rng() > 0.95, phase: rng() * 30 }))
  const radius = Math.round(size * 0.215)
  const planet = createPlanet(radius)
  const planetX = cx + Math.round(Math.min(w * 0.13, 56))
  const planetY = Math.round(view.top + tall * 0.44)

  // ── The lookout ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#12172e', '#1c2240', '#2a3254', '#333c60'], 9)
  for (let x = (cx % 62) - 62; x < w; x += 62) rect(room, x, 0, 1, floor, INK)
  for (let y = view.top - 26; y > 0; y -= 34) rect(room, 0, y, w, 1, INK)
  poly(room, octagon(view.left - 10, view.top - 10, view.right + 10, view.bottom + 8, 34), INK)
  poly(room, octagon(view.left - 9, view.top - 9, view.right + 9, view.bottom + 7, 33), HULL_LIGHT)
  poly(room, octagon(view.left - 7, view.top - 7, view.right + 8, view.bottom + 7, 32), HULL)
  poly(room, octagon(view.left - 2, view.top - 2, view.right + 2, view.bottom + 2, 30), INK)
  poly(room, octagon(view.left, view.top, view.right, view.bottom, 29), 0)
  // Ribs: two, out of the way of the planet
  const rib = view.left + Math.round(half * 0.5)
  rect(room, rib - 2, view.top, 5, tall, INK)
  rect(room, rib - 1, view.top, 3, tall, HULL)
  rect(room, rib - 1, view.top, 1, tall, HULL_LIGHT)
  for (let x = view.left + 40; x < view.right - 34; x += 34) {
    rect(room, x, view.top - 6, 2, 2, INK)
    rect(room, x, view.bottom + 4, 2, 2, INK)
  }
  // A strip of warm light runs around the room
  const strip = Math.max(3, view.top - 15)
  rect(room, 0, strip, w, 3, HULL_DARK)
  rect(room, 0, strip + 1, w, 1, hex('#ffd9a8'))
  rect(room, 0, floor - 5, w, 5, HULL_DARK)
  rect(room, 0, floor - 5, w, 1, HULL_LIGHT)

  const deck = createPixels(w, h)
  const tones = ['#4a5482', '#374068', '#262d4e', '#181d36', '#0e1124'].map(hex)
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) deck.data[y * w + x] = tones[clamp(Math.floor(k * 4.7 + dither(x, y)), 0, 4)]!
  }
  for (let i = -9; i <= 9; i++) line(deck, cx + i * 42, floor, cx + i * 78, h, 1, hex('#1a2040'))
  for (const k of [0.14, 0.36, 0.68]) rect(deck, 0, floor + (h - floor) * k, w, 1, hex('#1a2040'))

  const front = createPixels(w, h)
  const ground = floor + 17
  // ── The garden: lettuce and strawberries under pink light ──
  const garden = cx - Math.round(Math.min(w * 0.45, 172))
  for (let i = 0; i < 3; i++) {
    const y = ground - 6 - i * 27
    rect(front, garden - 21, y - 2, 43, 7, hex('#e3e6f2'))
    rect(front, garden - 21, y + 3, 43, 2, hex('#a3abc9'))
    rect(front, garden - 20, y - 25, 41, 2, HULL_LIGHT)
    rect(front, garden - 18, y - 23, 37, 1, hex('#ffd0e8'))
    for (let k = 0; k < 4; k++) {
      const x = garden - 15 + k * 10
      const grown = 5 + ((k * 3 + i * 5) % 5)
      for (let a = -2; a <= 2; a++) line(front, x, y - 3, x + a * 2.4, y - 3 - grown + Math.abs(a) * 1.6, 2, [hex('#3f9a6a'), hex('#63bf78'), hex('#8fdc86')][(a + k + 4) % 3]!)
      if (i === 1) rect(front, x + 1, y - 5, 2, 2, hex('#ff5a5a'))
    }
  }
  rect(front, garden - 23, ground - 86, 2, 88, HULL_LIGHT)
  rect(front, garden + 22, ground - 86, 2, 88, HULL_LIGHT)

  // ── An armchair for one ──
  const seat = cx - Math.round(Math.min(w * 0.2, 78))
  const chair = createPixels(w, h)
  const cushion = hex('#4f6fa8')
  ellipse(chair, seat + 2, ground, 17, 3, INK)
  ellipse(chair, seat + 2, ground - 1, 15, 2, HULL_LIGHT)
  rect(chair, seat, ground - 11, 5, 11, HULL_LIGHT)
  poly(chair, [[seat - 21, ground - 66], [seat - 15, ground - 72], [seat - 8, ground - 70], [seat - 6, ground - 26], [seat + 18, ground - 23], [seat + 21, ground - 17], [seat + 14, ground - 11], [seat - 12, ground - 11], [seat - 20, ground - 20]], hex('#e3e6f2'))
  poly(chair, [[seat - 21, ground - 66], [seat - 17, ground - 69], [seat - 14, ground - 20], [seat - 9, ground - 11], [seat - 12, ground - 11], [seat - 20, ground - 20]], hex('#a3abc9'))
  poly(chair, [[seat - 14, ground - 68], [seat - 8, ground - 67], [seat - 6, ground - 24], [seat + 18, ground - 21], [seat + 17, ground - 17], [seat - 11, ground - 17]], cushion)
  // ── Table with tea and a small plant ──
  const table = seat + 43
  rect(front, table - 1, ground - 20, 3, 20, HULL_LIGHT)
  ellipse(front, table, ground, 9, 2, HULL_LIGHT)
  rect(front, table - 13, ground - 23, 27, 3, hex('#e3e6f2'))
  rect(front, table - 13, ground - 20, 27, 1, hex('#8690b4'))
  rect(front, table - 9, ground - 30, 7, 7, AMBER)
  rect(front, table - 9, ground - 30, 2, 7, hex('#ffe0b8'))
  rect(front, table - 2, ground - 28, 1, 3, AMBER)
  ellipse(front, table + 7, ground - 27, 4, 3, hex('#c9dcf4'))
  for (const [dx, dy] of [[-4, -10], [0, -14], [5, -9]] as const) {
    line(front, table + 7, ground - 29, table + 7 + dx, ground - 28 + dy, 1, hex('#3f9a6a'))
    disc(front, table + 7 + dx, ground - 28 + dy, 1, hex('#8fdc86'))
  }
  // ── Console on the right ──
  const panel = cx + Math.round(Math.min(w * 0.45, 170))
  poly(front, [[panel - 24, ground], [panel - 21, ground - 27], [panel + 30, ground - 27], [panel + 33, ground]], HULL)
  poly(front, [[panel - 21, ground - 27], [panel - 13, ground - 42], [panel + 38, ground - 42], [panel + 30, ground - 27]], HULL_DARK)
  rect(front, panel - 13, ground - 43, 51, 2, HULL_LIGHT)
  rect(front, panel - 21, ground - 27, 52, 1, HULL_LIGHT)
  rect(front, panel - 24, ground - 1, 57, 2, INK)
  for (let i = 0; i < 3; i++) rect(front, panel - 14 + i * 14, ground - 19, 10, 9, HULL_DARK)

  const planetLight = bakeGlow(w, h, planetX - 10, floor + 12, Math.min(150, w * 0.45), 36, floor)
  const gardenLight = bakeGlow(w, h, garden, ground - 42, 44, 62)
  const stripLight = bakeGlow(w, h, cx, strip, w * 0.7, 34)

  return {
    paint(out, t) {
      out.data.set(space.data)
      for (const { x, y, level, big, phase } of stars) {
        const shine = level * ((t + phase) % 29 < 1.2 ? 0.4 : 1)
        tint(out, x, y, hex('#f4f2ff'), shine)
        if (big) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) tint(out, x + dx, y + dy, hex('#cfd6ff'), shine * 0.4)
      }
      // A moon on its way around: behind, then in front
      const orbit = t * 0.035 + 2.4
      const moonX = planetX + Math.cos(orbit) * radius * 2.7
      const moonY = planetY + Math.sin(orbit) * radius * 0.5 + Math.cos(orbit) * radius * 0.78
      const paintMoon = () => {
        disc(out, moonX, moonY, 5, hex('#4c4a72'))
        disc(out, moonX - 1, moonY - 1, 4, hex('#b9b8d8'))
        disc(out, moonX - 2, moonY - 2, 2, hex('#e9e8fa'))
      }
      if (Math.sin(orbit) < 0) paintMoon()
      glow(out, planetX - 6, planetY - 4, radius * 1.5, radius * 1.5, hex('#ffb98a'), 0.26)
      blit(out, planet.layer, planetX - planet.center, planetY - planet.center)
      if (Math.sin(orbit) >= 0) paintMoon()
      // A shuttle coming home
      const trip = (t * 5) % (w + 240)
      const sx = Math.round(w + 40 - trip)
      const sy = Math.round(view.top + tall * 0.2 + trip * 0.07)
      for (let k = 0; k < 20; k++) tint(out, sx + 9 + k, sy + 1 - k * 0.07, CYAN, 0.7 * (1 - k / 20))
      poly(out, [[sx - 9, sy + 1], [sx - 3, sy - 2], [sx + 7, sy - 3], [sx + 9, sy + 3], [sx - 6, sy + 3]], hex('#dfe3f2'))
      rect(out, sx - 6, sy + 2, 14, 1, hex('#8690b4'))
      poly(out, [[sx + 4, sy - 3], [sx + 9, sy - 7], [sx + 9, sy - 2]], AMBER)
      rect(out, sx - 4, sy - 1, 3, 1, hex('#26305a'))
      // Light slides along the glass
      for (let y = view.top; y < view.bottom; y++) {
        for (const [dx, wide] of [[26, 7], [38, 2]] as const) {
          const from = view.right - dx - Math.round((y - view.top) * 0.55)
          for (let x = from; x < from + wide; x++) tint(out, x, y, hex('#dfe8ff'), 0.05)
        }
      }

      overlay(out, room)
      stripLight(out, AMBER, 0.2)
      overlay(out, deck)
      reflect(out, floor, t * 0.3, hex('#181d36'), { near: 0.62, far: 0.96, sway: 0.3 })
      planetLight(out, SUNLIGHT, 0.3)

      paintShadow(out, garden, ground + 2, 26)
      paintShadow(out, panel + 4, ground + 1, 30)
      overlay(out, front)
      gardenLight(out, PINK, 0.3)
      paintSteam(out, table - 7, ground - 32, t, hex('#ffffff'), 12)
      // Console: a chart of the orbit and lights that take turns
      for (let i = 0; i < 40; i++) {
        const y = ground - 35 + Math.sin(i * 0.3 + t * 0.5) * 3
        rect(out, panel - 13 + i + 4 * (1 - (y - ground + 42) / 15), y, 1, 1, CYAN)
      }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
        const on = (t * 0.5 + i * 1.3 + k * 2.1) % 4 < 2
        const color = [AMBER, CYAN, PINK][(i + k) % 3]!
        rect(out, panel - 12 + i * 14 + (k % 2) * 4, ground - 17 + Math.floor(k / 2) * 4, 2, 2, on ? color : mix(color, INK, 0.7))
      }

      overlay(out, chair)
      const nod = Math.sin(t * 2.1) > 0.6 ? 1 : 0
      paintSide(out, seat - 1, ground, PILOT, { seated: true, nod, hand: [13, 20], farHand: [16, 19] })
      // Armrest, over the hip
      rect(out, seat - 9, ground - 30, 22, 3, hex('#e3e6f2'))
      rect(out, seat - 9, ground - 27, 22, 1, hex('#8690b4'))

      const patrol = Math.sin(t * 0.07)
      const rx = Math.round(cx + Math.min(w * 0.27, 96) + patrol * Math.min(w * 0.08, 30))
      const ry = Math.round(ground - 26 + Math.sin(t * 1.1) * 2)
      paintShadow(out, rx, ground + 3, 10, 0.3)
      paintRobot(out, rx, ry, t, Math.cos(t * 0.07) > 0 ? 1 : -1)
    },
  }
}
