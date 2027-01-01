/** Relojería: a whole wall ticking, and somebody putting one more watch back together. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  disc,
  gradient,
  hex,
  mix,
  overlay,
  rect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBust, type Person } from './people.ts'
import { paintBoards } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#1d120f')
const WOOD = hex('#7c4a2c')
const WOOD_LIGHT = hex('#b97a45')
const WOOD_DARK = hex('#47281d')
const GOLD = hex('#e0ab4f')
const GOLD_LIGHT = hex('#ffe09a')
const GOLD_DARK = hex('#94632c')
const DIAL = hex('#f7ead0')
const LAMP = hex('#ffd68a')
const TROUSERS = hex('#54485a')

const WATCHMAKER: Person = { skin: hex('#e5ab86'), hair: hex('#d8cfc8'), top: hex('#5c6f6a'), style: 'beard' }

type Kind = 'round' | 'school' | 'sun' | 'regulator' | 'cuckoo' | 'square'

interface Clock {
  kind: Kind
  x: number
  y: number
  r: number
  /** Nobody gets them to agree. */
  late: number
}

const dial = (p: Pixels, x: number, y: number, r: number) => {
  disc(p, x, y, r, DIAL)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const mark = r > 6 && i % 3 === 0
    const k = r - (mark ? 1.6 : 1.1)
    if (r > 4 || i % 3 === 0) rect(p, x + Math.sin(a) * k - (mark ? 0.4 : 0), y - Math.cos(a) * k - (mark ? 0.4 : 0), mark ? 2 : 1, mark ? 2 : 1, mark ? INK : hex('#a5825c'))
  }
}

/** The case of each clock; hands and pendulums go on top, every frame. */
const paintCase = (p: Pixels, { kind, x, y, r }: Clock) => {
  if (kind === 'round') {
    disc(p, x, y, r + 3, GOLD_DARK)
    disc(p, x, y, r + 2, GOLD)
    for (let a = 3.4; a < 5.8; a += 0.1) rect(p, x + Math.cos(a) * (r + 1.8), y + Math.sin(a) * (r + 1.8), 1, 1, GOLD_LIGHT)
  } else if (kind === 'school') {
    const o = r + 4
    const c = Math.round(o * 0.42)
    poly(p, [[x - c, y - o], [x + c + 1, y - o], [x + o + 1, y - c], [x + o + 1, y + c + 1], [x + c + 1, y + o + 1], [x - c, y + o + 1], [x - o, y + c + 1], [x - o, y - c]], WOOD)
    line(p, x - c, y - o, x + c, y - o, 1, WOOD_LIGHT)
    line(p, x - c, y - o, x - o, y - c, 1, WOOD_LIGHT)
    poly(p, [[x - 6, y + o], [x + 7, y + o], [x + 7, y + o + 9], [x, y + o + 13], [x - 6, y + o + 9]], WOOD)
    rect(p, x - 3, y + o + 1, 7, 8, INK)
    disc(p, x, y, r + 1, GOLD_DARK)
  } else if (kind === 'sun') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const reach = r + (i % 2 === 0 ? 9 : 6)
      line(p, x + Math.sin(a) * r, y - Math.cos(a) * r, x + Math.sin(a) * reach, y - Math.cos(a) * reach, i % 2 === 0 ? 2 : 1, i % 2 === 0 ? GOLD : GOLD_DARK)
    }
    disc(p, x, y, r + 1, GOLD)
  } else if (kind === 'regulator') {
    rect(p, x - r - 4, y - r - 5, r * 2 + 9, r * 2 + 30, WOOD)
    rect(p, x - r - 4, y - r - 5, 1, r * 2 + 30, WOOD_LIGHT)
    rect(p, x - r - 2, y - r - 3, r * 2 + 5, r * 2 + 26, WOOD_DARK)
    poly(p, [[x - r - 6, y - r - 5], [x, y - r - 13], [x + r + 7, y - r - 5]], WOOD)
    line(p, x - r - 6, y - r - 5, x, y - r - 13, 1, WOOD_LIGHT)
    rect(p, x - r - 6, y - r - 5, r * 2 + 13, 2, WOOD_LIGHT)
    rect(p, x - r - 6, y + r + 23, r * 2 + 13, 3, WOOD_LIGHT)
    disc(p, x, y, r + 1, GOLD_DARK)
  } else if (kind === 'cuckoo') {
    rect(p, x - r - 4, y - r - 7, r * 2 + 9, r * 2 + 12, hex('#6b3f28'))
    for (let dx = -r - 2; dx < r + 4; dx += 3) rect(p, x + dx, y - r - 7, 1, r * 2 + 12, WOOD_DARK)
    poly(p, [[x - r - 9, y - r - 5], [x, y - r - 18], [x + r + 10, y - r - 5], [x + r + 7, y - r - 3], [x, y - r - 13], [x - r - 6, y - r - 3]], hex('#8a4a34'))
    for (let i = 0; i <= r + 9; i += 3) for (const side of [-1, 1]) rect(p, x + side * i, y - r - 18 + i * 0.95, 2, 2, hex('#d9c7a8'))
    rect(p, x - 2, y - r - 9, 5, 6, INK)
    for (const side of [-1, 1]) disc(p, x + side * (r + 3), y + r + 4, 2, hex('#5f8a5a'))
    disc(p, x, y, r + 1, GOLD_DARK)
  } else {
    rect(p, x - r - 3, y - r - 3, r * 2 + 7, r * 2 + 7, hex('#3f5f5a'))
    rect(p, x - r - 3, y - r - 3, r * 2 + 7, 1, hex('#7fa39a'))
    rect(p, x - r - 3, y - r - 3, 1, r * 2 + 7, hex('#7fa39a'))
    disc(p, x, y, r + 1, GOLD_DARK)
  }
  dial(p, x, y, r)
}

const pendulum = (out: Pixels, x: number, y: number, length: number, angle: number, bob: number) => {
  const bx = x + Math.sin(angle) * length
  const by = y + Math.cos(angle) * length
  line(out, x, y, bx, by, 1, GOLD_DARK)
  disc(out, bx, by, bob, GOLD)
  rect(out, Math.round(bx) - Math.max(0, bob - 1), Math.round(by) - Math.max(0, bob - 1), 1, 1, GOLD_LIGHT)
}

const hand = (out: Pixels, x: number, y: number, turns: number, length: number, thick: number, color: Color) => {
  const a = turns * Math.PI * 2
  line(out, x, y, x + Math.sin(a) * length, y - Math.cos(a) * length, thick, color)
}

const paintHands = (out: Pixels, { x, y, r, late }: Clock, t: number) => {
  // Ten past ten, which is when watches look their best
  const minutes = 610 + late + t / 60
  hand(out, x, y, minutes / 720, r * 0.5, r > 8 ? 2 : 1, INK)
  hand(out, x, y, minutes / 60, r * 0.78, 1, INK)
  if (r > 6) hand(out, x, y, Math.floor(t + late) / 60, r * 0.8, 1, hex('#c9483a'))
  rect(out, x, y, 1, 1, GOLD_DARK)
}

const paintClock = (out: Pixels, clock: Clock, t: number) => {
  const { kind, x, y, r, late } = clock
  const swing = Math.sin((t + late) * Math.PI * (kind === 'cuckoo' ? 1.3 : 1))
  if (kind === 'school') pendulum(out, x, y + r + 4, 7, swing * 0.3, 1)
  if (kind === 'regulator') pendulum(out, x, y + r + 1, 16, swing * 0.24, 2)
  if (kind === 'cuckoo') {
    for (const [side, length] of [[-1, 17], [1, 23]] as const) {
      rect(out, x + side * 3, y + r + 5, 1, length, GOLD_DARK)
      rect(out, x + side * 3 - 1, y + r + 5 + length, 3, 6, hex('#6e7f4f'))
    }
    pendulum(out, x, y + r + 5, 13, swing * 0.36, 1)
    // The bird comes out twice a minute
    const show = (t + late * 9 + 30) % 30
    if (show < 4) {
      const reach = Math.round(clamp(Math.min(show, 4 - show) * 2) * 2)
      const peck = show > 0.6 && show < 3.4 && Math.sin(show * 7) > 0 ? 1 : 0
      rect(out, x - 1, y - r - 8 + peck, 3 + reach, 4, hex('#7fc0d0'))
      rect(out, x + 2 + reach, y - r - 7 + peck, 2, 1, hex('#ffb84a'))
      rect(out, x + reach, y - r - 7 + peck, 1, 1, INK)
    }
  }
  paintHands(out, clock, t)
}

/** Knees apart under the bench, feet on the rail of the stool. */
const paintLegs = (out: Pixels, x: number, top: number, foot: number) => {
  for (const side of [-1, 1]) line(out, x + side * 9, top + 4, x + side * 12, foot - 1, 2, INK)
  rect(out, x - 11, foot - 9, 23, 2, INK)
  rect(out, x - 10, top, 21, 5, WOOD_DARK)
  for (const side of [-1, 1]) {
    const color = side === -1 ? mix(TROUSERS, INK, 0.28) : TROUSERS
    line(out, x + side * 4, top + 2, x + side * 7, top + 5, 7, color)
    line(out, x + side * 7, top + 5, x + side * 6, foot - 12, 6, color)
    rect(out, x + side * 6 - 4 + (side === 1 ? 1 : 0), foot - 12, 8, 2, hex('#8a5a3c'))
    rect(out, x + side * 6 - 4 + (side === 1 ? 1 : 0), foot - 10, 8, 1, INK)
  }
}

export const createClocks: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.77)
  const cx = Math.round(w / 2)
  const bench = floor - 24
  const tallX = Math.round(Math.min(w / 2 - 24, 134))
  const tallTop = bench - 92
  const rng = createRng(64)

  // ── The wall: paper with stripes, panels below ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#21140f', '#38221a', '#543324', '#64402b'], 12)
  for (let y = 0; y < floor; y++) {
    for (let x = 0; x < w; x++) {
      const stripe = (((x - cx) % 16) + 16) % 16
      const shift = Math.floor((x - cx) / 16) * 7 + 700
      if (stripe < 7) tint(room, x, y, INK, 0.16)
      else if (stripe === 11 && (y + shift) % 14 < 3) tint(room, x, y, GOLD, 0.2)
      else if ((stripe === 10 || stripe === 12) && (y + shift) % 14 === 1) tint(room, x, y, GOLD, 0.2)
    }
  }
  rect(room, 0, 0, w, 6, WOOD_DARK)
  rect(room, 0, 6, w, 1, WOOD_LIGHT)
  const panel = bench - 4
  rect(room, 0, panel, w, floor - panel, WOOD_DARK)
  rect(room, 0, panel, w, 3, WOOD)
  rect(room, 0, panel, w, 1, WOOD_LIGHT)
  for (let x = (cx % 34) - 34; x < w; x += 34) {
    rect(room, x + 4, panel + 7, 27, floor - panel - 12, hex('#3a2018'))
    rect(room, x + 4, panel + 7, 27, 1, INK)
    rect(room, x + 4, floor - 6, 27, 1, WOOD)
  }
  paintBoards(room, floor, ['#5f3a28', '#43271f', '#2c1a18', '#1c1113', '#130c0f'], 5)

  // ── Every clock that fits ──
  const clocks: Clock[] = []
  const kinds: readonly Kind[] = ['school', 'round', 'cuckoo', 'sun', 'regulator', 'square', 'round', 'school', 'sun', 'cuckoo', 'round', 'regulator', 'square']
  const needs: Record<Kind, number> = { round: 12, square: 12, sun: 17, school: 26, cuckoo: 36, regulator: 34 }
  const columns = Math.ceil(w / 2 / 42)
  let pick = 0
  for (let i = -columns; i <= columns; i++) {
    const x = cx + i * 42
    const behindTall = Math.abs(Math.abs(x - cx) - tallX) < 30
    const limit = behindTall ? tallTop - 22 : i === 0 ? bench - 72 : bench - 14
    let y = 30 + (Math.abs(i) % 2) * 9 + Math.round(rng() * 4)
    while (y + 12 < limit) {
      pick = (pick + 1 + Math.floor(rng() * 2)) % kinds.length
      let kind = kinds[pick]!
      if (y + needs[kind] > limit) kind = rng() < 0.5 ? 'round' : 'square'
      const r = kind === 'round' ? 7 + Math.floor(rng() * 4) : kind === 'sun' || kind === 'cuckoo' ? 6 : kind === 'school' ? 8 : 7
      if (kind === 'cuckoo' || kind === 'regulator') y += 4
      const clock = { kind, x, y, r, late: Math.floor(rng() * 5) - 2 }
      clocks.push(clock)
      paintCase(room, clock)
      y += needs[kind] + 28
    }
  }

  // ── Grandfather clocks ──
  const tall = [-1, 1].map((side) => ({ x: cx + side * tallX, late: side }))
  for (const { x } of tall) {
    const base = floor + 7
    rect(room, x - 15, tallTop, 31, 34, WOOD)
    rect(room, x - 15, tallTop, 2, 34, WOOD_LIGHT)
    rect(room, x - 11, tallTop + 34, 23, base - tallTop - 58, WOOD)
    rect(room, x - 11, tallTop + 34, 1, base - tallTop - 58, WOOD_LIGHT)
    rect(room, x - 15, base - 24, 31, 24, WOOD)
    rect(room, x - 15, base - 24, 2, 24, WOOD_LIGHT)
    rect(room, x - 10, base - 18, 21, 12, WOOD_DARK)
    rect(room, x - 17, base - 3, 35, 3, WOOD_DARK)
    rect(room, x - 17, base - 26, 35, 2, WOOD_LIGHT)
    // A swan-neck top with a brass ball
    poly(room, [[x - 17, tallTop], [x - 15, tallTop - 7], [x - 5, tallTop - 11], [x - 3, tallTop - 4], [x + 4, tallTop - 4], [x + 6, tallTop - 11], [x + 16, tallTop - 7], [x + 18, tallTop]], WOOD)
    line(room, x - 15, tallTop - 7, x - 5, tallTop - 11, 1, WOOD_LIGHT)
    line(room, x + 6, tallTop - 11, x + 16, tallTop - 7, 1, WOOD_LIGHT)
    disc(room, x, tallTop - 7, 2, GOLD)
    rect(room, x - 17, tallTop, 35, 2, WOOD_LIGHT)
    rect(room, x - 17, tallTop + 33, 35, 2, WOOD_LIGHT)
    rect(room, x - 12, tallTop + 4, 25, 27, GOLD_DARK)
    for (const [dx, dy] of [[-11, 5], [9, 5], [-11, 27], [9, 27]] as const) rect(room, x + dx, tallTop + dy, 3, 3, GOLD)
    disc(room, x, tallTop + 17, 11, GOLD)
    dial(room, x, tallTop + 17, 10)
    rect(room, x - 8, tallTop + 39, 17, base - tallTop - 68, INK)
    rect(room, x - 8, tallTop + 39, 17, 1, GOLD_DARK)
  }

  // ── The bench ──
  const half = Math.round(Math.min(78, tallX - 26))
  const drawer = Math.min(34, half - 32)
  const front = createPixels(w, h)
  const foot = floor + 17
  for (const side of [-1, 1]) {
    const from = side === -1 ? cx - half + 4 : cx + half - drawer - 11
    rect(front, from, bench + 6, drawer + 8, foot - bench - 6, WOOD)
    rect(front, from, bench + 6, 1, foot - bench - 6, WOOD_LIGHT)
    for (let row = 0; row < 3; row++) {
      const x = from + 4
      const y = bench + 9 + row * 10
      rect(front, x, y, drawer, 8, mix(WOOD, WOOD_LIGHT, 0.24))
      rect(front, x, y, drawer, 1, WOOD_LIGHT)
      rect(front, x, y + 7, drawer, 1, WOOD_DARK)
      rect(front, x + Math.round(drawer / 2) - 2, y + 3, 4, 2, GOLD)
    }
  }
  rect(front, cx - half, bench, half * 2 + 1, 6, WOOD_LIGHT)
  rect(front, cx - half, bench, half * 2 + 1, 1, hex('#e5ab70'))
  rect(front, cx - half, bench + 5, half * 2 + 1, 2, WOOD_DARK)
  rect(front, cx - 27, bench - 1, 55, 5, hex('#3f6a5c'))
  rect(front, cx - 27, bench - 1, 55, 1, hex('#6f9a86'))

  const tools = createPixels(w, h)
  // Glass dome with a movement inside
  const dome = cx - half + 15
  rect(tools, dome - 9, bench - 3, 19, 3, WOOD_DARK)
  rect(tools, dome - 9, bench - 3, 19, 1, WOOD_LIGHT)
  for (let y = 0; y < 27; y++) {
    const side = y < 8 ? 8 * Math.sqrt(1 - ((8 - y) / 8.5) ** 2) : 8
    rect(tools, dome - side, bench - 30 + y, 1, 1, hex('#cfd8c8'))
    rect(tools, dome + side, bench - 30 + y, 1, 1, hex('#8f9a8c'))
  }
  rect(tools, dome - 3, bench - 31, 7, 1, hex('#cfd8c8'))
  rect(tools, dome, bench - 33, 1, 2, GOLD)
  rect(tools, dome - 5, bench - 6, 11, 3, GOLD_DARK)
  rect(tools, dome - 4, bench - 12, 1, 6, GOLD)
  rect(tools, dome + 4, bench - 12, 1, 6, GOLD)
  disc(tools, dome, bench - 17, 5, GOLD)
  dial(tools, dome, bench - 17, 4)
  // A cup with screwdrivers
  const cup = dome + 16
  for (const [dx, color] of [[0, '#c9483a'], [2, '#5f8a8a'], [5, '#e0ab4f'], [7, '#8a5a8a']] as const) {
    line(tools, cup + dx, bench - 8, cup + dx * 1.5 - 1, bench - 18, 1, hex('#cfd2cc'))
    rect(tools, cup + dx * 1.6 - 1, bench - 21, 2, 5, hex(color))
  }
  rect(tools, cup - 1, bench - 9, 10, 9, hex('#7f8f8a'))
  rect(tools, cup - 1, bench - 9, 2, 9, hex('#bccbc4'))
  // Loose wheels waiting on the mat
  const gear = (x: number, y: number, r: number, color: Color) => {
    ellipse(tools, x, y, r, r * 0.5, color)
    rect(tools, x, y, 1, 1, INK)
  }
  gear(cx + 22, bench - 1, 4, GOLD)
  gear(cx - 22, bench - 1, 3, GOLD_DARK)
  // Jointed lamp on the right
  const lx = cx + half - 12
  ellipse(tools, lx, bench - 1, 8, 2, INK)
  line(tools, lx, bench - 2, lx + 6, bench - 25, 2, hex('#35504a'))
  line(tools, lx + 6, bench - 25, lx - 10, bench - 43, 2, hex('#35504a'))
  disc(tools, lx + 6, bench - 25, 2, GOLD)
  poly(tools, [[lx - 10, bench - 48], [lx - 4, bench - 42], [lx - 17, bench - 31], [lx - 26, bench - 41]], hex('#4f7a6c'))
  line(tools, lx - 11, bench - 48, lx - 26, bench - 42, 1, hex('#8fb8a4'))
  line(tools, lx - 25, bench - 40, lx - 17, bench - 32, 2, hex('#fff3cf'))

  const lamp = bakeGlow(w, h, lx - 34, bench - 22, 74, 52)
  const ambient = bakeGlow(w, h, cx, bench - 50, Math.min(w * 0.6, 210), 130)
  const spill = bakeGlow(w, h, cx, floor + 12, 130, 34, floor)
  const dust = Array.from({ length: 26 }, () => ({ x: rng(), y: rng(), phase: rng() * 9 }))

  return {
    paint(out, t) {
      out.data.set(room.data)
      for (const clock of clocks) paintClock(out, clock, t)
      for (const { x, late } of tall) {
        pendulum(out, x, tallTop + 40, floor - tallTop - 64, Math.sin(t * Math.PI * 0.72 + late) * 0.075, 5)
        for (const [dx, drop] of [[-5, 18], [5, 25]] as const) {
          rect(out, x + dx, tallTop + 40, 1, drop, GOLD_DARK)
          rect(out, x + dx - 1, tallTop + 40 + drop, 3, 9, GOLD)
          rect(out, x + dx - 1, tallTop + 40 + drop, 1, 9, GOLD_LIGHT)
        }
        paintHands(out, { kind: 'round', x, y: tallTop + 17, r: 10, late }, t)
      }
      ambient(out, LAMP, 0.26)

      // Under the bench it is dark, but somebody is sitting there
      for (let y = floor - 2; y < foot; y++) for (let x = cx - half + 6; x < cx + half - 6; x++) tint(out, x, y, INK, 0.5)
      paintLegs(out, cx, bench + 10, foot)

      // Bent over the watch, loupe on
      const breath = Math.sin(t * 1.1) > 0.2 ? 1 : 0
      const look = t % 17 > 15 ? 0 : 3
      const fy = bench - 36 + look
      paintBust(out, cx, bench, WATCHMAKER, { nod: look, eyes: 'closed' })
      // Waistcoat and bow tie
      poly(out, [[cx - 7, bench - 24], [cx - 2, bench - 20], [cx - 1, bench], [cx - 10, bench]], hex('#7a4a34'))
      poly(out, [[cx + 8, bench - 24], [cx + 3, bench - 20], [cx + 2, bench], [cx + 11, bench]], hex('#8a5640'))
      rect(out, cx - 2, bench - 22, 5, 3, hex('#c9483a'))
      line(out, cx + 7, bench - 25, cx + 12, bench - 19, 1, mix(WATCHMAKER.top, LAMP, 0.6))
      // Loupe over one eye, its strap around the head
      line(out, cx - 6, fy - 4, cx + 6, fy - 2, 1, hex('#8a5a3c'))
      disc(out, cx + 3, fy + 1, 3, GOLD_DARK)
      disc(out, cx + 3, fy + 1, 2, GOLD)
      disc(out, cx + 3, fy + 2, 1, look > 0 ? hex('#d8f2f4') : hex('#8fb0b8'))
      overlay(out, front)

      // Both hands meet at the watch
      const fine = Math.sin(t * 0.37) > -0.3 ? Math.sin(t * 2.3) : 0
      disc(out, cx, bench - 3, 4, GOLD_DARK)
      disc(out, cx, bench - 3, 3, GOLD_LIGHT)
      rect(out, cx - 1, bench - 4, 2, 2, hex('#b5483a'))
      rect(out, cx, bench - 8, 1, 1, GOLD)
      for (const side of [-1, 1]) {
        const hx = cx + side * (9 - (side === 1 ? fine * 0.8 : 0))
        const hy = bench - 4 - (side === 1 ? Math.max(0, fine) : 0)
        line(out, cx + side * 12, bench - 18 + breath * 0.4, cx + side * 18, bench - 6, 6, mix(WATCHMAKER.top, side === -1 ? INK : LAMP, 0.2))
        line(out, cx + side * 18, bench - 6, hx + side * 2, hy, 5, mix(WATCHMAKER.top, side === -1 ? INK : LAMP, 0.16))
        ellipse(out, hx, hy, 2, 2, WATCHMAKER.skin)
        line(out, hx - side, hy - 1, cx + side * 3, bench - 4, 1, hex('#e6e9e4'))
      }
      overlay(out, tools)
      // The balance wheel under the glass never stops
      tint(out, dome + Math.round(Math.sin(t * 6)), bench - 8, GOLD_LIGHT, 0.9)
      lamp(out, LAMP, 0.42)
      spill(out, LAMP, 0.2)
      for (const { x, y, phase } of dust) {
        const px = lx - 60 + ((x * 74 + Math.sin(t * 0.2 + phase) * 8 + 74) % 74)
        const py = bench - 46 + ((y * 42 + t * 0.9 + phase * 5) % 42)
        tint(out, px, py, GOLD_LIGHT, 0.24)
      }
    },
  }
}
