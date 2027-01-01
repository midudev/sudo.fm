/** Acuario: jellyfish and a manta behind the biggest glass in town. */
import {
  clamp,
  createPixels,
  createRng,
  disc,
  dither,
  glow,
  gradient,
  hex,
  mix,
  noise,
  overlay,
  rect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBack, paintShadow, paintStanding, type Figure } from './figures.ts'
import { ellipse, inEllipse, line, poly, stamp } from './shapes.ts'

const WALL = hex('#0b1030')
const RIM = hex('#2a4a86')
const GLOW = hex('#7fd8f0')
const INK = hex('#0a0d26')

const VISITOR: Figure = { skin: hex('#d99a6e'), hair: hex('#241a30'), top: hex('#a84a5c'), trousers: hex('#262a52'), shoes: hex('#c9c2d8'), style: 'long' }
const SITTER: Figure = { skin: hex('#c98a68'), hair: hex('#3a2230'), top: hex('#33566e'), trousers: hex('#262a52'), shoes: hex('#c9c2d8'), style: 'beanie' }

interface Jelly {
  x: number
  y: number
  size: number
  phase: number
  bell: Color
  light: Color
}

/** The bell squeezes, the rest follows a moment later. */
const paintJelly = (out: Pixels, { x, y, size, phase, bell, light }: Jelly, t: number) => {
  const beat = Math.sin(t * 1.5 + phase)
  const jx = x + Math.sin(t * 0.17 + phase) * 12
  const jy = y + Math.sin(t * 0.21 + phase * 2) * 12 - beat * size * 0.1
  const rx = size * (1 - beat * 0.13)
  const ry = size * (0.82 + beat * 0.1)
  glow(out, jx, jy, size * 3, size * 2.8, bell, 0.34)
  // Tentacles: long thin ones and frilly arms
  for (let i = -3; i <= 3; i++) {
    const length = size * (2.5 + ((i * i * 7) % 5) * 0.28)
    for (let k = 0; k < length; k++) {
      const sway = Math.sin(k * 0.16 - t * 1.5 - phase + i * 0.5) * (k / length) * size * 0.34
      tint(out, jx + i * rx * 0.27 + sway, jy + k, light, 0.62 * (1 - k / length))
    }
  }
  for (let i = -1; i <= 1; i++) {
    const length = size * 1.9
    for (let k = 0; k < length; k++) {
      const sway = Math.sin(k * 0.22 - t * 1.5 - phase + i * 1.8) * (k / length) * size * 0.3
      const wide = Math.max(1, Math.round(size * 0.24 * (1 - k / length) + Math.sin(k * 0.9 + i) * 0.9))
      for (let d = 0; d < wide; d++) tint(out, jx + i * size * 0.24 + sway + d, jy + k, bell, 0.72 * (1 - k / length))
    }
  }
  stamp(out, jx, jy, size, [-1.2, -1.1, 1.2, 0.3], (u, v) => {
    const su = (u * size) / rx
    const sv = (v * size) / ry
    const scallop = 0.12 * Math.abs(Math.sin(su * 8))
    if (sv > scallop || su * su + sv * sv > 1) return null
    if (su * su + sv * sv > 0.8) return light
    if (inEllipse(su, sv, -0.35, -0.55, 0.22, 0.16)) return hex('#ffffff')
    if (sv > scallop - 0.14) return light
    return Math.abs(Math.sin(su * 4.5)) < 0.25 ? mix(bell, light, 0.45) : bell
  })
}

/** Seen from below, wings up and down. */
const paintManta = (out: Pixels, x: number, y: number, size: number, way: 1 | -1, t: number) => {
  const flap = Math.sin(t * 1.1)
  const up = size * (0.78 + flap * 0.2)
  const down = size * (0.56 - flap * 0.3)
  const back = hex('#1c3f7a')
  const belly = hex('#9fd0e6')
  const at = (dx: number, dy: number) => [x + dx * size * way, y + dy] as const
  line(out, x - size * 0.5 * way, y, x - size * 1.6 * way, y + 3 - flap * 2, 1, back)
  const wing = (reach: number) => [at(0.52, -3 * Math.sign(reach)), at(0.36, reach * 0.24), at(0.16, reach * 0.55), at(-0.08, reach * 0.85), at(-0.34, reach), at(-0.24, reach * 0.66), at(-0.24, reach * 0.36), at(-0.36, reach * 0.14), at(-0.56, 0)]
  poly(out, wing(-up), mix(back, hex('#4f8fc0'), 0.3))
  poly(out, wing(down), back)
  poly(out, [at(0.62, -2), at(0.3, -size * 0.13), at(-0.55, -1), at(-0.55, 1), at(-0.2, size * 0.13), at(0.5, size * 0.1)], back)
  poly(out, [at(0.5, 2), at(0.3, down * 0.26), at(0.06, down * 0.5), at(-0.12, down * 0.42), at(-0.3, 3)], belly)
  for (let i = 0; i < 3; i++) line(out, x + (0.24 - i * 0.09) * size * way, y + 4, x + (0.2 - i * 0.09) * size * way, y + 8, 1, mix(belly, back, 0.6))
  line(out, x + size * 0.56 * way, y - 1, x + size * 0.78 * way, y - 3, 2, back)
  line(out, x + size * 0.56 * way, y + 3, x + size * 0.78 * way, y + 4, 2, back)
  rect(out, x + size * 0.44 * way, y - 1, 2, 2, hex('#e9fbff'))
}

const paintFish = (out: Pixels, x: number, y: number, size: number, way: 1 | -1, body: Color, stripe: Color, t: number) => {
  const tail = Math.sin(t * 6 + x) > 0 ? 1 : 0
  ellipse(out, x, y, size, size * 0.62, body)
  poly(out, [[x - way * size * 0.8, y], [x - way * (size * 1.7), y - size * 0.6 + tail], [x - way * (size * 1.7), y + size * 0.6 + tail]], body)
  poly(out, [[x - way * size * 0.3, y - size * 0.5], [x - way * size * 0.5, y - size], [x + way * size * 0.3, y - size * 0.5]], stripe)
  rect(out, x - 1, y - size * 0.5, 2, size, stripe)
  rect(out, x + way * size * 0.6, y - 1, 1, 1, INK)
}

export const createAquarium: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.77)
  const cx = Math.round(w / 2)
  const top = Math.round(Math.max(10, floor - Math.max(168, h * 0.6)))
  const sand = floor - 20

  const water = createPixels(w, h)
  gradient(water, top, floor, ['#58c6e4', '#2b93c9', '#1b65a8', '#17458a', '#142f6b'], 18)
  // Light falls from the surface
  for (let i = 0; i < 7; i++) {
    const x0 = w * (0.04 + i * 0.16)
    for (let y = top; y < floor; y++) {
      const k = (y - top) / (floor - top)
      const from = Math.round(x0 - (y - top) * 0.3)
      for (let x = from; x < from + 12 + k * 16; x++) if ((1 - k) * 0.6 > dither(x, y)) tint(water, x, y, hex('#c4f3f4'), 0.22)
    }
  }
  // Reef
  const reef = createPixels(w, h)
  const rng = createRng(33)
  for (const [seed, lift, color] of [[2, 26, '#1b4c8a'], [6, 10, '#183a74']] as const) {
    for (let x = 0; x < w; x++) {
      const y = Math.round(sand - lift * (0.3 + noise(x / 34, 0, seed) * 1.3) - noise(x / 6, 1, seed) * 4)
      rect(reef, x, y, 1, floor - y, hex(color))
      rect(reef, x, y, 1, 1, mix(hex(color), GLOW, 0.3))
    }
  }
  const corals = ['#e8718c', '#f0a05a', '#b06ad0', '#5fd0b0'].map(hex)
  for (let x = -4; x < w + 6; x += 12 + Math.floor(rng() * 16)) {
    const color = mix(corals[Math.floor(rng() * 4)]!, hex('#1b4c8a'), 0.25)
    const base = sand + 7 + rng() * 5
    const kind = rng()
    if (kind < 0.4) {
      // Branches
      for (let i = -2; i <= 2; i++) {
        const tall = 11 + rng() * 15
        line(reef, x, base, x + i * 4, base - tall * 0.6, 2, color)
        line(reef, x + i * 4, base - tall * 0.6, x + i * 5, base - tall, 2, color)
        rect(reef, x + i * 5 - 1, base - tall - 1, 2, 2, mix(color, hex('#ffffff'), 0.4))
      }
    } else if (kind < 0.7) {
      const r = 6 + Math.floor(rng() * 5)
      ellipse(reef, x, base - r * 0.4, r, r * 0.8, color)
      for (let i = 0; i < 9; i++) rect(reef, x - r * 0.7 + rng() * r * 1.4, base - r * 0.9 + rng() * r * 0.8, 2, 1, mix(color, hex('#ffffff'), 0.35))
    } else {
      for (let i = 0; i < 4; i++) {
        const tall = 9 + rng() * 14
        rect(reef, x + i * 5 - 8, base - tall, 4, tall, color)
        rect(reef, x + i * 5 - 8, base - tall, 4, 1, mix(color, hex('#ffffff'), 0.5))
        rect(reef, x + i * 5 - 7, base - tall + 1, 2, 1, INK)
      }
    }
  }
  for (let x = 0; x < w; x++) {
    const y = Math.round(sand + 9 + noise(x / 20, 0, 12) * 5)
    rect(reef, x, y, 1, floor - y, hex('#3f7fae'))
    rect(reef, x, y, 1, 1, hex('#8fc9dc'))
  }

  // ── The dark room ──
  const room = createPixels(w, h)
  gradient(room, 0, top, ['#070a20', '#0b1030', '#101742'], 6)
  rect(room, 0, top - 3, w, 3, RIM)
  rect(room, 0, top - 1, w, 2, INK)
  rect(room, 0, floor - 4, w, 4, INK)
  rect(room, 0, floor - 4, w, 1, RIM)
  const pane = Math.round(Math.max(118, w / 3))
  for (const side of [-1, 1]) for (let x = pane / 2; x < w; x += pane) rect(room, cx + side * x - 1, top, 2, floor - top - 4, mix(WALL, RIM, 0.35))
  const tones = ['#20508c', '#173a72', '#112a58', '#0c1c40', '#080f28'].map(hex)
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) room.data[y * w + x] = tones[clamp(Math.floor(k * 4.8 + dither(x, y)), 0, 4)]!
  }

  const jellies: Jelly[] = [
    { x: cx - 62, y: top + 46, size: 20, phase: 0, bell: hex('#f08ab8'), light: hex('#ffd3ea') },
    { x: cx + 66, y: top + 66, size: 15, phase: 2.1, bell: hex('#c58af0'), light: hex('#ecd6ff') },
    { x: cx + 8, y: top + 30, size: 10, phase: 4, bell: hex('#ff9f9a'), light: hex('#ffe0d3') },
    { x: cx + 148, y: top + 36, size: 12, phase: 1.2, bell: hex('#f08ab8'), light: hex('#ffd3ea') },
    { x: cx - 156, y: top + 72, size: 13, phase: 3.3, bell: hex('#c58af0'), light: hex('#ecd6ff') },
    { x: cx + 236, y: top + 64, size: 16, phase: 5.2, bell: hex('#ff9f9a'), light: hex('#ffe0d3') },
    { x: cx - 246, y: top + 40, size: 15, phase: 0.8, bell: hex('#f08ab8'), light: hex('#ffd3ea') },
  ].filter(({ x }) => x > -20 && x < w + 20)
  const school = Array.from({ length: 34 }, () => ({ a: rng() * Math.PI * 2, r: 0.7 + rng() * 0.5, y: (rng() - 0.5) * 16, s: rng() }))

  const childX = cx - Math.round(Math.min(w * 0.13, 48))
  const ground = floor + 11

  const paintChild = (out: Pixels, t: number) => {
    const coat = hex('#e0a63f')
    const hop = t % 9 < 0.5 ? 1 : 0
    const y = ground - hop
    paintShadow(out, childX, ground, 8)
    for (const side of [-1, 1]) {
      rect(out, childX + side * 3 - 2, y - 15, 5, 12, hex('#3a4a86'))
      rect(out, childX + side * 3 - 2, y - 3, 5, 3, hex('#e0605c'))
    }
    poly(out, [[childX - 8, y - 13], [childX - 7, y - 31], [childX - 4, y - 34], [childX + 5, y - 34], [childX + 8, y - 31], [childX + 9, y - 13]], coat)
    rect(out, childX - 5, y - 30, 11, 13, hex('#c9584c'))
    rect(out, childX - 5, y - 30, 11, 1, hex('#ef8f6b'))
    rect(out, childX - 3, y - 24, 7, 5, hex('#a84438'))
    disc(out, childX, y - 40, 6, hex('#2a1a24'))
    for (const side of [-1, 1]) {
      disc(out, childX + side * 7, y - 44, 2, hex('#2a1a24'))
      rect(out, childX + side * 6, y - 44, 1, 2, hex('#e0605c'))
      rect(out, childX + side * 7, y - 31, 1, 15, mix(coat, GLOW, 0.5))
    }
    rect(out, childX - 2, y - 35, 4, 2, hex('#b9775a'))
    // Pointing at the big one
    line(out, childX - 6, y - 29, childX - 15, y - 41, 4, mix(coat, INK, 0.15))
    disc(out, childX - 16, y - 43, 1, hex('#d99a6e'))
  }

  return {
    paint(out, t) {
      out.data.set(water.data)
      // A shoal turning around
      const sx = cx + Math.sin(t * 0.06) * w * 0.26
      const sy = top + (floor - top) * 0.56
      for (const fish of school) {
        const a = fish.a + t * 0.22
        const deep = Math.sin(a)
        rect(out, sx + Math.cos(a) * 62 * fish.r, sy + deep * 9 + fish.y, 4, deep > 0 ? 2 : 1, deep > 0 ? hex('#cdeef5') : hex('#5aa6cf'))
      }
      overlay(out, reef)
      const loop = w + 320
      const mx = ((t * 8 + w * 0.75) % loop) - 160
      paintManta(out, mx, top + (floor - top) * 0.47 + Math.sin(t * 0.16) * 14, 58, 1, t)
      for (const [i, [body, stripe]] of ([['#ff9f4a', '#fff2dc'], ['#ffd84f', '#2a5aa0'], ['#ff9f4a', '#fff2dc'], ['#6fe0d0', '#1b4c8a'], ['#ffd84f', '#2a5aa0']] as const).entries()) {
        const way = i % 2 === 0 ? 1 : -1
        const span = w + 60
        const fx = ((((t * (4 + i * 0.9) * way + i * 97) % span) + span) % span) - 30
        paintFish(out, Math.round(fx), Math.round(sand - 14 - (i % 3) * 13 + Math.sin(t * 0.5 + i * 2) * 4), 4 + (i % 2), way, hex(body), hex(stripe), t)
      }
      for (const jelly of jellies) paintJelly(out, jelly, t)
      // Bubbles
      for (let i = 0; i < 16; i++) {
        const age = (t * 0.07 + i * 0.137) % 1
        const bx = w * (0.18 + (i % 3) * 0.32) + Math.sin(age * 16 + i) * 3 + (i % 5) * 2
        tint(out, bx, sand - age * (sand - top), hex('#e6fbff'), 0.75)
      }
      overlay(out, room)

      // The water dances on the floor
      for (let y = floor + 1; y < h; y++) {
        const k = (y - floor) / (h - floor)
        for (let x = 0; x < w; x++) {
          const ripple = Math.abs(noise(x / 15 + t * 0.16, y / 5 - t * 0.1, 51) - 0.5) + Math.abs(noise(x / 9 - t * 0.12, y / 4, 52) - 0.5)
          if (ripple < 0.1 * (1 - k * 0.7)) tint(out, x, y, GLOW, 0.34 * (1 - k))
        }
      }
      for (const jelly of jellies) glow(out, jelly.x + Math.sin(t * 0.17 + jelly.phase) * 12, floor + 12, jelly.size * 3, 14, jelly.bell, 0.3, floor)

      paintChild(out, t)
      const adult = childX + 29
      paintShadow(out, adult, ground, 14)
      paintStanding(out, adult, ground, VISITOR, { back: true, rim: GLOW, hands: [[-19, 20], [14, 24]] })
      // Somebody who came to listen to music
      const bench = cx + Math.round(Math.min(w * 0.3, 112))
      const seat = floor + 14
      paintShadow(out, bench, seat + 15, 30)
      for (const dx of [-24, 21]) rect(out, bench + dx, seat + 3, 4, 13, INK)
      for (const dx of [-11, -3]) {
        rect(out, bench + dx, seat + 4, 6, 9, SITTER.trousers)
        rect(out, bench + dx, seat + 12, 6, 3, SITTER.shoes)
      }
      paintBack(out, bench - 4, seat, { ...SITTER, headphones: true }, { nod: Math.sin(t * 2.1) > 0.6 ? 1 : 0, rim: GLOW })
      rect(out, bench - 30, seat, 61, 5, hex('#1c2f5e'))
      rect(out, bench - 30, seat, 61, 1, hex('#5a9ccc'))
    },
  }
}
