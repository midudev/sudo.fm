/** Biblioteca: green lamps, moonlight and somebody who lost track of time. */
import {
  bakeGlow,
  clamp,
  createClouds,
  createPixels,
  createRng,
  createStars,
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
  paintStars,
  rect,
  scroll,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBust, type Person } from './people.ts'
import { paintSteam } from './props.ts'
import { line, poly } from './shapes.ts'

const WOOD = hex('#6b3f2c')
const WOOD_LIGHT = hex('#a5683f')
const WOOD_DARK = hex('#3a211d')
const DEEP = hex('#1a1013')
const BRASS = hex('#d9a441')
const LAMP = hex('#ffd78f')
const MOON = hex('#c9dcff')
const BOOKS = ['#8a3f3a', '#b5713f', '#4f6a5a', '#3f5a7a', '#6a4a70', '#c9a05f', '#7a5a48', '#94555a'].map(hex)

const READER: Person = { skin: hex('#eeb48c'), hair: hex('#6a3526'), top: hex('#3f6f66'), style: 'bun', glasses: true }

/** One bookcase, from `top` to `base`. */
const paintShelves = (p: Pixels, x: number, width: number, top: number, base: number, seed: number) => {
  const rng = createRng(seed)
  rect(p, x, top, width, base - top, WOOD)
  rect(p, x, top, 2, base - top, WOOD_LIGHT)
  rect(p, x + width - 2, top, 2, base - top, WOOD_DARK)
  for (let y = base - 5; y > top + 8; y -= 24) {
    rect(p, x + 3, y - 20, width - 6, 20, DEEP)
    for (let bx = x + 4; bx < x + width - 6; ) {
      const roll = rng()
      if (roll < 0.06) {
        bx += 4 + Math.floor(rng() * 6)
        continue
      }
      const bw = 2 + Math.floor(rng() * 3)
      const bh = 11 + Math.floor(rng() * 7)
      const color = mix(BOOKS[Math.floor(rng() * BOOKS.length)]!, DEEP, 0.18 + rng() * 0.22)
      if (bx + bw > x + width - 4) break
      rect(p, bx, y - bh, bw, bh, color)
      rect(p, bx, y - bh, 1, bh, mix(color, LAMP, 0.16))
      if (bw > 2 && rng() < 0.5) rect(p, bx, y - bh + 3, bw, 1, mix(color, BRASS, 0.6))
      bx += bw + (rng() < 0.1 ? 1 : 0)
    }
    rect(p, x + 2, y, width - 4, 2, WOOD_LIGHT)
    rect(p, x + 2, y + 2, width - 4, 2, WOOD_DARK)
  }
}

export const createLibrary: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w / 2)
  const table = floor - 16
  const half = Math.round(Math.min(46, w * 0.18))
  const win = { top: Math.max(Math.round(h * 0.1), floor - 210), bottom: floor - 40 }

  const night = createPixels(w, h)
  gradient(night, 0, win.bottom, ['#0c1430', '#18264f', '#2c4274', '#4f6a9a'], 14)
  const moonY = win.top + Math.round((win.bottom - win.top) * 0.36)
  glow(night, cx + 12, moonY, 52, 52, MOON, 0.4)
  disc(night, cx + 12, moonY, 13, hex('#f4f4ff'))
  disc(night, cx + 8, moonY - 3, 2, hex('#dbe0f4'))
  disc(night, cx + 16, moonY + 5, 2, hex('#dbe0f4'))
  const stars = createStars(w, win.bottom - 20, 29, 1.6).filter((s) => Math.hypot(s.x - cx - 12, s.y - moonY) > 17)
  const clouds = createClouds(w, 44, 71, 0.3, () => hex('#6a80b0'))

  const room = createPixels(w, h)
  for (let y = 0; y < floor; y++) for (let x = 0; x < w; x++) room.data[y * w + x] = clamp(1.1 - y / floor) > dither(x, y) ? DEEP : hex('#2c1b1e')
  // Arched window
  const arch = (y: number, r: number) => (y < win.top + r ? Math.sqrt(Math.max(0, r * r - (win.top + r - y) ** 2)) : r)
  for (let y = win.top - 5; y < win.bottom + 4; y++) {
    const outer = Math.round(y < win.top + half ? Math.sqrt(Math.max(0, (half + 5) ** 2 - (win.top + half - y) ** 2)) : half + 5)
    rect(room, cx - outer, y, outer * 2 + 1, 1, WOOD_LIGHT)
    rect(room, cx - outer + 2, y, outer * 2 - 3, 1, WOOD)
  }
  for (let y = win.top; y < win.bottom; y++) {
    const r = Math.round(arch(y, half))
    rect(room, cx - r, y, r * 2 + 1, 1, 0)
  }
  for (const dx of [-Math.round(half / 3), Math.round(half / 3)]) for (let y = win.top; y < win.bottom; y++) if (Math.abs(dx) < arch(y, half)) rect(room, cx + dx, y, 2, 1, WOOD)
  for (let y = win.top + half; y < win.bottom; y += 27) rect(room, cx - half, y, half * 2 + 1, 2, WOOD)
  rect(room, cx - half - 9, win.bottom + 2, half * 2 + 19, 4, WOOD_LIGHT)
  rect(room, cx - half - 9, win.bottom + 5, half * 2 + 19, 2, WOOD_DARK)

  // Bookcases on both sides, up to the ceiling
  const shelf = 66
  const first = half + 16
  const columns = Math.ceil((w / 2 - first) / shelf)
  const top = -6
  for (let i = 0; i < columns; i++) {
    paintShelves(room, cx + first + i * shelf, shelf, top, floor - 2, 11 + i)
    paintShelves(room, cx - first - (i + 1) * shelf, shelf, top, floor - 2, 41 + i)
  }
  // Tall screens have room for more books over the window
  if (win.top > 70) paintShelves(room, cx - first, first * 2, top, win.top - 24, 90)
  // Ladder on its brass rail
  const rail = Math.max(14, floor - 148)
  rect(room, cx + first, rail, w, 2, BRASS)
  const lx = cx + first + 26
  for (const dx of [0, 15]) line(room, lx + dx + 12, rail - 2, lx + dx - 6, floor + 4, 2, WOOD_LIGHT)
  for (let y = rail + 8; y < floor; y += 11) {
    const shift = 12 - ((y - rail) / (floor - rail)) * 18
    rect(room, lx + shift, y, 15, 2, hex('#c98a52'))
  }

  // Herringbone floor
  const tones = ['#5e3628', '#452620', '#2f1a19', '#1f1214', '#130c0f'].map(hex)
  for (let y = floor; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = ((y - floor) / (h - floor)) * 4.6 + (Math.floor((x + y * 2) / 14) % 2 === 0 ? 0.25 : -0.15)
      room.data[y * w + x] = tones[clamp(Math.floor(k + dither(x, y)), 0, 4)]!
    }
  }

  // ── The reading table ──
  const reach = Math.round(Math.min(118, w * 0.46))
  const desk = createPixels(w, h)
  rect(desk, cx - reach, table - 2, reach * 2, 5, WOOD_LIGHT)
  rect(desk, cx - reach, table - 2, reach * 2, 1, hex('#d08f5a'))
  rect(desk, cx - reach + 3, table + 3, reach * 2 - 6, 4, WOOD)
  rect(desk, cx - reach + 3, table + 6, reach * 2 - 6, 1, WOOD_DARK)
  for (const dx of [-reach + 9, reach - 16]) {
    rect(desk, cx + dx, table + 7, 7, floor + 17 - table, WOOD)
    rect(desk, cx + dx, table + 7, 2, floor + 17 - table, WOOD_LIGHT)
    rect(desk, cx + dx - 1, floor + 22, 9, 3, WOOD_DARK)
  }
  const pile = (x: number, count: number, seed: number) => {
    for (let i = 0; i < count; i++) {
      const color = BOOKS[(i * 3 + seed) % 8]!
      const off = ((i * 7 + seed) % 5) - 2
      rect(desk, x + off, table - 7 - i * 5, 26 - (i % 3) * 3, 5, color)
      rect(desk, x + off, table - 7 - i * 5, 26 - (i % 3) * 3, 1, mix(color, LAMP, 0.35))
      rect(desk, x + off + 22 - (i % 3) * 3, table - 6 - i * 5, 3, 3, hex('#eadbbd'))
    }
  }
  const side = Math.round(Math.min(58, w * 0.24))
  pile(cx + Math.min(side + 14, reach - 24), 3, 1)
  // Banker's lamps
  const lamps = [cx - side, cx + side - 8].map((x) => {
    rect(desk, x - 6, table - 4, 13, 2, BRASS)
    rect(desk, x, table - 21, 2, 17, BRASS)
    poly(desk, [[x - 12, table - 19], [x - 8, table - 27], [x + 10, table - 27], [x + 14, table - 19]], hex('#2f8a5f'))
    rect(desk, x - 8, table - 27, 18, 1, hex('#7fd6a0'))
    rect(desk, x - 11, table - 20, 24, 1, hex('#1f5f45'))
    rect(desk, x - 8, table - 19, 18, 1, hex('#fff3cf'))
    return bakeGlow(w, h, x + 1, table - 8, 46, 22, table - 18)
  })

  /** The chair and the legs under the table. One foot swings with the story. */
  const paintLegs = (out: Pixels, t: number) => {
    const trousers = hex('#565a8c')
    const back = mix(trousers, DEEP, 0.42)
    const sole = floor + 15
    for (let dx = -17; dx <= 17; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) + Math.abs(dy) * 4 < 18) tint(out, cx + dx, sole + dy, DEEP, 0.5)
    for (const dx of [-13, 12]) {
      rect(out, cx + dx, table + 7, 2, sole - table - 7, WOOD)
      rect(out, cx + dx, sole - 1, 2, 1, WOOD_DARK)
    }
    rect(out, cx - 13, table + 12, 27, 3, WOOD)
    rect(out, cx - 13, table + 15, 27, 1, WOOD_DARK)
    rect(out, cx - 11, sole - 7, 23, 1, WOOD_DARK)
    const shoe = (x: number, y: number) => {
      rect(out, x - 2, y - 4, 5, 2, hex('#f3e6cf'))
      rect(out, x - 3, y - 3, 8, 2, hex('#b5503f'))
      rect(out, x - 3, y - 1, 8, 1, hex('#5a2426'))
    }
    const swing = Math.sin(t * 1.1)
    // The foot on the floor, then the knee that rests over it
    line(out, cx - 4, table + 9, cx - 3, sole - 5, 5, back)
    shoe(cx - 3, sole)
    line(out, cx - 6, table + 10, cx + 7, table + 12, 6, trousers)
    line(out, cx + 7, table + 12, cx + 9 + swing, sole - 10, 5, trousers)
    shoe(cx + 10 + swing, sole - 6)
  }

  const motes = Array.from({ length: 34 }, (_, i) => ({ x: ((i * 61.8) % 100) / 100, y: ((i * 38.2) % 100) / 100, phase: i * 1.7 }))

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(night.data)
      paintStars(out, stars, t, hex('#eef2ff'))
      scroll(out, clouds, moonY - 4, t * 1.3)
      paintFlash(out, lightning(t, storm) * 0.34, hex('#e2eaff'), win.bottom)
      paintRain(out, t, Math.max(rain, storm), hex('#c9d8f4'), win.bottom)
      overlay(out, room)

      // A moonbeam with dust floating in it
      for (let y = win.top + 20; y < table; y++) {
        const k = (y - win.top) / (table - win.top)
        const from = cx - half + k * 30
        for (let x = Math.round(from); x < from + half * 1.7; x++) if (0.3 * (1 - k * 0.5) > dither(x, y)) tint(out, x, y, MOON, 0.12)
      }
      for (const { x, y, phase } of motes) {
        const mx = cx - half + x * half * 2.6 + Math.sin(t * 0.21 + phase) * 9
        const my = win.top + 30 + (((y * (table - win.top) - t * 1.3) % (table - win.top)) + (table - win.top)) % (table - win.top)
        tint(out, mx, my, hex('#fff6e0'), 0.25 + Math.sin(t * 0.7 + phase) * 0.2)
      }

      // Somebody reading. Every so often, a page turns
      const turn = (t % 14) / 0.9
      const nod = Math.sin(t * 0.5) > 0.7 ? 1 : 0
      rect(out, cx - 12, table - 33, 25, 30, WOOD_DARK)
      rect(out, cx - 12, table - 33, 25, 2, WOOD)
      paintBust(out, cx, table, READER, { nod: nod + 1, eyes: t % 5.9 < 0.16 ? 'closed' : 'down' })
      paintLegs(out, t)
      overlay(out, desk)
      poly(out, [[cx - 17, table - 1], [cx - 15, table - 9], [cx, table - 7], [cx, table + 1]], hex('#f3e6cf'))
      poly(out, [[cx + 18, table - 1], [cx + 16, table - 9], [cx + 1, table - 7], [cx + 1, table + 1]], hex('#e2d1b3'))
      for (let i = 0; i < 3; i++) {
        rect(out, cx - 13, table - 6 + i * 2, 10, 1, hex('#b9a58e'))
        rect(out, cx + 4, table - 6 + i * 2, 10, 1, hex('#a8937c'))
      }
      if (turn < 1) line(out, cx + 1, table - 1, cx + Math.cos(turn * Math.PI) * 14, table - 6 - Math.sin(turn * Math.PI) * 9, 1, hex('#fff6e4'))
      for (const dx of [-17, 15]) rect(out, cx + dx, table - 5, 4, 4, READER.skin)
      for (const s of [-1, 1]) line(out, cx + s * 12, table - 17, cx + s * 17, table - 4, 4, mix(READER.top, DEEP, 0.15))

      // A cup of tea within reach
      const cup = cx - reach + Math.round(Math.min(30, w * 0.1))
      rect(out, cup - 2, table - 3, 13, 1, hex('#cdb9a0'))
      rect(out, cup, table - 10, 8, 7, hex('#f3e6cf'))
      rect(out, cup, table - 10, 2, 7, hex('#fffaf0'))
      rect(out, cup + 8, table - 9, 2, 1, hex('#f3e6cf'))
      rect(out, cup + 9, table - 8, 1, 2, hex('#f3e6cf'))
      rect(out, cup + 8, table - 6, 2, 1, hex('#f3e6cf'))
      paintSteam(out, cup + 2, table - 12, t, hex('#fff2dc'), 11)
      lamps.forEach((light, i) => light(out, LAMP, 0.42 + Math.sin(t * 0.4 + i * 2) * 0.015))
    },
  }
}
