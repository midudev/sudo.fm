/** Lavandería: open all night, with a book and forty minutes left on the clock. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  disc,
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
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { facingPen, paintPasserby, paintShadow, paintSide, type Figure } from './figures.ts'
import { paintLights, skyline, visibleLights } from './props.ts'
import { paintTiles } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#1a1730')
const MINT_DARK = hex('#3d8580')
const MINT_LIGHT = hex('#b5ead4')
const SHELL = hex('#f3e9ea')
const SHELL_SHADE = hex('#c5b9c9')
const PINK = hex('#ff7aa8')
const STEEL = hex('#a7b0c4')
const WHITE = hex('#fdfbf6')
const CLOTHES = ['#e2694a', '#f0b94f', '#3f8fae', '#f6efe2', '#c9506a', '#5f5aa8'].map(hex)

const READER: Figure = {
  skin: hex('#e2a07a'),
  hair: hex('#2f2136'),
  top: hex('#e0a63f'),
  trousers: hex('#4a5590'),
  shoes: hex('#fdfbf6'),
  style: 'long',
  glasses: true,
}

const SIGN = [
  '.###...#..#...#...#',
  '#...#..#..#...#...#',
  '....#..#..#...#...#',
  '...#...####...#####',
  '..#.......#...#...#',
  '.#........#...#...#',
  '#####.....#...#...#',
]

const SLOT = 40
const WASHER = 46

interface Drum {
  x: number
  y: number
  /** Turns per second, in radians. 0 is an empty machine. */
  speed: number
  seed: number
  water: boolean
}

/** Clothes going round behind the glass. */
const paintDrum = (out: Pixels, { x, y, speed, seed, water }: Drum, t: number) => {
  const r = 11
  const a = t * speed + seed
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const wave = Math.sin(t * 2.1 + seed) * 1.2
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy)
      if (d > r + 0.3) continue
      let color = mix(hex('#2c3350'), hex('#4a5478'), d > 8.5 ? 0.2 : 0.6)
      if (speed === 0) {
        if ((dx + 30) % 3 === 0 && (dy + 30) % 3 === 0) color = hex('#20263f')
      } else {
        const u = dx * cos + dy * sin
        const v = -dx * sin + dy * cos
        // Each garment is the area closest to its middle, and they pile up towards the bottom
        let near = Infinity
        let second = Infinity
        let which = 0
        for (let i = 0; i < 7; i++) {
          const at = i * 0.9 + seed * 1.7
          const reach = 3.5 + ((i * 5 + seed) % 4) * 1.7
          const gap = Math.hypot(u - Math.cos(at) * reach, v - Math.sin(at) * reach)
          if (gap < near) {
            second = near
            near = gap
            which = i
          } else if (gap < second) second = gap
        }
        if (near < 5.4 && dy > -5 + Math.sin(u * 0.6 + seed) * 2.5) {
          const tone = CLOTHES[(which + seed) % CLOTHES.length]!
          color = second - near < 0.9 ? mix(tone, INK, 0.4) : (u + v * 0.6 + 40) % 5 < 1 ? mix(tone, WHITE, 0.3) : tone
        }
        if (water) {
          const level = 3 + wave * (dx / r)
          if (dy > level) color = mix(color, hex('#7fc8e8'), 0.42)
          else if (dy > level - 2 && noise(dx / 2 + t * 0.9, dy, seed) > 0.42) color = WHITE
        }
      }
      rect(out, x + dx, y + dy, 1, 1, color)
    }
  }
  // Glass
  for (let k = 0; k < 7; k++) tint(out, x - 8 + k * 0.7, y - 1 - k, WHITE, 0.5)
  for (let k = 0; k < 4; k++) tint(out, x - 5 + k * 0.7, y - 1 - k, WHITE, 0.35)
}

export const createLaundromat: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.75)
  const cx = Math.round(w / 2)
  const glass = cx - 46
  const first = cx - 36
  const ceiling = Math.round(Math.max(10, Math.min(floor - 170, h * 0.12)))
  const top = ceiling + 20
  const sill = floor - 18

  // ── The street ──
  const street = createPixels(w, h)
  gradient(street, 0, floor, ['#0d1030', '#1a1a47', '#34285f', '#5d3a72'], 14)
  const lights = skyline(street, { seed: 83, base: sill, min: 60, max: 120, color: hex('#1a1738'), light: hex('#e8b06a'), lit: 0.16, darkBelow: sill - 46 })
  // Shops on the other side
  rect(street, 0, sill - 42, w, 42, hex('#231d45'))
  const shops = [
    [glass - 62, 44, '#ffb45e'],
    [glass - 118, 46, '#5fd8d0'],
    [glass - 176, 48, '#ff7aa8'],
    [glass - 236, 48, '#ffb45e'],
  ] as const
  for (const [x, width, color] of shops) {
    const tone = hex(color)
    glow(street, x + width / 2, sill - 24, 44, 36, tone, 0.32)
    rect(street, x, sill - 31, width, 31, mix(tone, INK, 0.35))
    rect(street, x + 2, sill - 28, width - 14, 20, mix(tone, WHITE, 0.25))
    rect(street, x + width - 10, sill - 28, 8, 28, mix(tone, WHITE, 0.1))
    for (let i = 0; i < 3; i++) rect(street, x + 5 + i * 9, sill - 17 - (i % 2) * 3, 6, 9 + (i % 2) * 3, mix(tone, INK, 0.55))
    for (let i = 0; i < width; i += 6) rect(street, x + i, sill - 36, 3, 5, WHITE)
    for (let i = 3; i < width; i += 6) rect(street, x + i, sill - 36, 3, 5, mix(tone, INK, 0.2))
  }
  rect(street, 0, sill, w, floor - sill, hex('#151231'))
  const blinking = visibleLights(street, lights)

  // ── The shop ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#3c8380', '#58a598', '#7cc7b4'], 9)
  for (let y = ceiling; y < floor; y += 9) rect(room, 0, y, w, 1, hex('#4f9a8f'))
  for (let y = ceiling, row = 0; y < floor; y += 9, row++) for (let x = (cx % 18) + (row % 2) * 9 - 18; x < w; x += 18) rect(room, x, y, 1, 9, hex('#4f9a8f'))
  // Ceiling
  rect(room, 0, 0, w, ceiling, hex('#24404e'))
  for (let y = 4; y < ceiling; y += 12) rect(room, 0, y, w, 1, hex('#1d3441'))
  rect(room, 0, ceiling, w, 2, MINT_LIGHT)
  // Shop front
  rect(room, 0, top - 4, glass + 5, sill - top + 9, INK)
  rect(room, 0, top, glass, sill - top, 0)
  for (let x = glass - 66; x > -4; x -= 66) rect(room, x, top, 3, sill - top, INK)
  rect(room, 0, top + 26, glass, 2, INK)
  rect(room, 0, sill + 1, glass + 8, 3, WHITE)
  rect(room, 0, sill + 4, glass + 8, 2, MINT_DARK)
  rect(room, 0, floor - 3, w, 3, MINT_DARK)
  paintTiles(room, floor, hex('#bfe0d2'), hex('#5a9f97'), hex('#121a33'), 13, cx)

  // ── Machines, two high ──
  const drums: Drum[] = []
  const displays: { x: number; y: number; seed: number }[] = []
  const count = Math.ceil((w - first) / SLOT) + 1
  const speeds = [1.5, 1.1, 0, 1.7, 1.3, 0, 1.2, 1.6, 1.4, 0, 1.1, 1.5, 1.3, 1.6]
  rect(room, first - 3, floor - WASHER * 2 - 9, w, 5, hex('#e88fae'))
  rect(room, first - 3, floor - WASHER * 2 - 9, w, 1, hex('#ffc6d8'))
  rect(room, first - 3, floor - WASHER * 2 - 4, 3, WASHER * 2 + 4, hex('#a85a80'))
  for (let i = 0; i < count; i++) {
    for (const level of [0, 1]) {
      const x = first + i * SLOT
      const y = floor - WASHER * (level + 1) - 3
      const mid = x + SLOT / 2 - 1
      rect(room, x, y, SLOT, WASHER, INK)
      rect(room, x, y, SLOT - 1, WASHER - 1, level === 0 ? SHELL : hex('#f6cfd9'))
      rect(room, x + SLOT - 4, y, 3, WASHER - 1, level === 0 ? SHELL_SHADE : hex('#d99ab0'))
      rect(room, x, y, SLOT - 1, 1, WHITE)
      // Controls
      rect(room, x + 2, y + 3, SLOT - 7, 9, level === 0 ? hex('#5f6a94') : hex('#b85a80'))
      rect(room, x + 5, y + 5, 11, 5, INK)
      displays.push({ x: x + 6, y: y + 6, seed: i * 2 + level })
      disc(room, x + 23, y + 7, 2, WHITE)
      for (const dx of [28, 31]) rect(room, x + dx, y + 6, 2, 2, hex('#ffd98a'))
      // Door
      const dy = y + 28
      disc(room, mid, dy + 1, 15, level === 0 ? SHELL_SHADE : hex('#d99ab0'))
      disc(room, mid, dy, 15, STEEL)
      disc(room, mid, dy, 14, hex('#dbe2ee'))
      disc(room, mid, dy, 12, hex('#6b7494'))
      rect(room, mid + 13, dy - 3, 3, 7, hex('#5f6a94'))
      const n = i * 2 + level
      drums.push({ x: mid, y: dy, speed: speeds[n % speeds.length]! * (n % 4 < 2 ? 1 : -1), seed: n + 1, water: level === 0 })
    }
  }
  rect(room, first - 3, floor - 3, w, 3, hex('#5f6a94'))
  const shown = drums.filter(({ x }) => x < w + 16)

  // Neon over the machines, a clock, and the price list
  const signX = cx - 2
  const signY = Math.round(Math.max(ceiling + 12, floor - WASHER * 2 - 44))
  // Tall walls have room for a mural of bubbles
  if (signY - ceiling > 70) {
    const mural = createRng(14)
    for (let i = 0; i < 26; i++) {
      const r = 3 + Math.floor(mural() ** 2 * 17)
      const x = glass + 18 + mural() * (w - glass - 18)
      const y = signY - 20 - r - mural() * (signY - ceiling - 30 - r * 2)
      const tone = [hex('#8fd6c4'), hex('#f3b6c8'), hex('#a8dce4')][i % 3]!
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy)
          if (x + dx < glass + 8 || d > r + 0.3) continue
          if (d > r - 1.4) tint(room, x + dx, y + dy, tone, 0.9)
          else tint(room, x + dx, y + dy, tone, 0.28)
        }
      }
      disc(room, x - r * 0.4, y - r * 0.4, Math.max(0, Math.round(r * 0.14)), WHITE)
    }
  }
  glow(room, signX + 18, signY + 7, 74, 42, PINK, 0.5)
  rect(room, signX - 7, signY - 6, 52, 26, hex('#dbe2ee'))
  rect(room, signX - 6, signY - 5, 50, 24, hex('#232048'))
  glow(room, signX + 18, signY + 7, 26, 14, PINK, 0.4)
  SIGN.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== '#') return
    rect(room, signX + dx * 2 + 1, signY + dy * 2 + 1, 2, 2, hex('#5a2450'))
  }))
  SIGN.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== '#') return
    rect(room, signX + dx * 2, signY + dy * 2, 2, 2, PINK)
    rect(room, signX + dx * 2, signY + dy * 2, 1, 1, hex('#ffe3ec'))
  }))
  const clockX = cx + 66
  const clockY = signY + 7
  disc(room, clockX, clockY, 11, INK)
  disc(room, clockX, clockY, 9, WHITE)
  for (let i = 0; i < 12; i++) rect(room, clockX + Math.sin((i * Math.PI) / 6) * 7.4, clockY - Math.cos((i * Math.PI) / 6) * 7.4, 1, 1, INK)
  for (const [x, color] of [[cx + 96, '#ffd98a'], [cx + 130, '#9fd8f0']] as const) {
    rect(room, x, signY - 5, 26, 27, WHITE)
    rect(room, x + 2, signY - 3, 22, 10, hex(color))
    disc(room, x + 13, signY + 2, 3, PINK)
    for (let i = 0; i < 4; i++) rect(room, x + 4, signY + 10 + i * 3, 11 + ((i * 5) % 7), 1, STEEL)
  }
  // Tubes of light. Tall windows leave them hanging lower
  const tubes: [number, number][] = []
  for (let x = cx - 200; x < w + 60; x += 112) tubes.push([x, Math.max(ceiling + 4, signY - 34)])
  for (const [x, y] of tubes) {
    if (y > ceiling + 8 && x > glass) for (const dx of [-24, 24]) rect(room, x + dx, ceiling, 1, y - ceiling, INK)
    else if (y > ceiling + 8) continue
    rect(room, x - 30, y - 3, 61, 2, INK)
    rect(room, x - 28, y - 1, 57, 2, hex('#f4fff6'))
  }

  // ── Bench and laundry, in front of everything ──
  const bench = cx - 54
  const seat = floor + 16
  const furniture = createPixels(w, h)
  rect(furniture, bench - 46, seat - 20, 116, 3, hex('#e88fae'))
  rect(furniture, bench - 46, seat - 20, 116, 1, hex('#ffc6d8'))
  rect(furniture, bench - 46, seat - 17, 116, 2, hex('#a85a80'))
  for (const dx of [-40, 60]) {
    line(furniture, bench + dx, seat - 15, bench + dx - 3, seat, 2, STEEL)
    line(furniture, bench + dx + 3, seat - 15, bench + dx + 6, seat, 2, mix(STEEL, INK, 0.3))
  }
  // Basket
  const basket = bench + 52
  const heap = createRng(8)
  for (let i = 0; i < 9; i++) ellipse(furniture, basket - 9 + i * 2.3, seat - 33 - heap() * 4 - Math.sin((i / 8) * Math.PI) * 3, 4, 3, CLOTHES[(i * 2 + 1) % 6]!)
  poly(furniture, [[basket - 14, seat - 33], [basket + 15, seat - 33], [basket + 12, seat - 20], [basket - 11, seat - 20]], hex('#5fb0d0'))
  rect(furniture, basket - 15, seat - 34, 31, 2, hex('#a5dcee'))
  for (let x = -9; x < 12; x += 5) for (const y of [29, 25]) rect(furniture, basket + x, seat - y, 3, 2, hex('#35789a'))
  // Soap bottle
  rect(furniture, bench - 34, seat - 33, 9, 13, hex('#ffd98a'))
  rect(furniture, bench - 34, seat - 33, 2, 13, WHITE)
  rect(furniture, bench - 32, seat - 37, 5, 4, hex('#3f8fae'))
  rect(furniture, bench - 32, seat - 29, 6, 5, PINK)
  // Trolley with a rail, further right
  const cart = cx + 128
  for (const dx of [-17, 17]) rect(furniture, cart + dx, seat - 62, 2, 42, STEEL)
  rect(furniture, cart - 17, seat - 63, 36, 2, hex('#dbe2ee'))
  for (const [dx, color, tall] of [[-11, '#3f8fae', 23], [-1, '#f6efe2', 27], [8, '#c9506a', 20]] as const) {
    rect(furniture, cart + dx + 3, seat - 61, 1, 3, INK)
    poly(furniture, [[cart + dx - 2, seat - 55], [cart + dx + 3, seat - 58], [cart + dx + 9, seat - 55], [cart + dx + 8, seat - 58 + tall], [cart + dx - 1, seat - 58 + tall]], hex(color))
    rect(furniture, cart + dx + 5, seat - 54, 1, tall - 5, mix(hex(color), INK, 0.3))
  }
  poly(furniture, [[cart - 21, seat - 21], [cart + 23, seat - 21], [cart + 19, seat - 5], [cart - 17, seat - 5]], hex('#dbe2ee'))
  for (let x = -16; x < 20; x += 5) rect(furniture, cart + x, seat - 19, 1, 13, hex('#8790ab'))
  rect(furniture, cart - 21, seat - 22, 44, 2, WHITE)
  for (const dx of [-14, 14]) disc(furniture, cart + dx, seat - 2, 2, INK)

  const tubeLight = bakeGlow(w, h, cx + 40, tubes[0]![1] + 2, Math.max(w * 0.75, 200), 150, ceiling + 2)
  const neonLight = bakeGlow(w, h, signX + 20, floor + 6, 130, 34, floor)

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(street.data)
      paintLights(out, blinking, t)
      paintFlash(out, lightning(t, storm) * 0.25, hex('#e6dcff'), sill)
      // A car every now and then, and somebody going home
      const trip = (t * 34) % 520
      const car = glass + 50 - trip
      if (car > -60) {
        rect(out, car, sill - 11, 40, 8, hex('#6b3a5e'))
        poly(out, [[car + 9, sill - 11], [car + 14, sill - 18], [car + 29, sill - 18], [car + 34, sill - 11]], hex('#6b3a5e'))
        rect(out, car + 14, sill - 16, 7, 5, hex('#ffd98a'))
        rect(out, car + 23, sill - 16, 6, 5, hex('#8a6a8c'))
        for (const dx of [8, 31]) disc(out, car + dx, sill - 3, 3, INK)
        glow(out, car - 10, sill - 7, 22, 10, hex('#fff0c0'), 0.5, 0, sill)
      }
      const span = glass + 90
      const walk = (((t * 6 + 60) % span) + span) % span - 30
      paintPasserby(out, Math.round(walk), sill + 7, 56, hex('#120f2b'), 1, t)
      if (weather > 0) {
        const head = sill - 50
        poly(out, [[walk - 13, head], [walk - 7, head - 7], [walk, head - 9], [walk + 8, head - 7], [walk + 14, head]], hex('#c9506a'))
      }
      paintRain(out, t, weather, hex('#cfd4ff'), sill)
      overlay(out, room)
      // Faint reflection of the tubes on the glass
      for (let x = 8; x < glass - 8; x++) if (x % 66 > 12 && x % 66 < 50) tint(out, x, top + 15, WHITE, 0.16)

      for (const drum of shown) paintDrum(out, drum, t)
      for (const { x, y, seed } of displays) {
        if (x > w) break
        const idle = speeds[seed % speeds.length] === 0
        const color = idle ? hex('#ff8a7a') : hex('#8ff5c0')
        const count_ = Math.floor(t / 15) + seed * 3
        for (let i = 0; i < 3; i++) if (!idle || i === 1) rect(out, x + i * 3 + (i > 0 ? 1 : 0), y + (idle ? 1 : 0), 2, idle ? 1 : 3 - ((count_ + i) % 2), color)
      }
      // Clock hands, in real time but tonight is always late
      const minutes = t / 60 + 44
      line(out, clockX, clockY, clockX + Math.sin((minutes * Math.PI) / 30) * 6, clockY - Math.cos((minutes * Math.PI) / 30) * 6, 1, INK)
      line(out, clockX, clockY, clockX + Math.sin(0.52 * 2.45) * 4, clockY - Math.cos(0.52 * 2.45) * 4, 1, INK)
      rect(out, clockX + Math.sin((Math.floor(t) * Math.PI) / 30) * 7, clockY - Math.cos((Math.floor(t) * Math.PI) / 30) * 7, 1, 1, PINK)

      tubeLight(out, hex('#eafff2'), 0.3)
      neonLight(out, PINK, 0.3 + Math.sin(t * 0.7) * 0.02)

      for (const [x, half] of [[bench + 11, 57], [cart, 22]] as const) paintShadow(out, x, seat, half, 0.4)
      overlay(out, furniture)
      // Turns the page every few seconds
      const page = clamp((t % 12) - 11, 0, 1)
      paintSide(out, bench, seat, READER, {
        seated: true,
        hand: [17, 11 - Math.round(Math.sin(page * Math.PI) * 3)],
        farHand: [20, 12],
        nod: 1,
        eyes: 'open',
      })
      const book = facingPen(out, bench, seat, 1)
      book.poly([[15, -45], [26, -47], [25, -32], [14, -31]], hex('#c9506a'))
      book.poly([[13, -45], [18, -43], [17, -31], [12, -33]], WHITE)
      book.line(13, -45, 12, -33, 1, hex('#c9506a'))
      if (page > 0) book.line(18, -43, 18 - Math.sin(page * Math.PI) * 6, -46, 1, WHITE)

      // A few bubbles get away
      for (let i = 0; i < 6; i++) {
        const age = (t * 0.045 + i / 6) % 1
        const x = first + 46 + i * 23 + Math.sin(age * 9 + i * 2) * 7
        const y = floor - 30 - age * (floor - ceiling - 44)
        const r = 1 + (i % 3)
        const color: Color = i % 2 === 0 ? hex('#ffe0ee') : hex('#e0fbff')
        for (let a = 0; a < 16; a++) tint(out, x + Math.cos(a * 0.393) * (r + 0.6), y + Math.sin(a * 0.393) * (r + 0.6), color, 0.55 * (1 - age))
        tint(out, x - 1, y - 1, WHITE, 1 - age)
      }
    },
  }
}
