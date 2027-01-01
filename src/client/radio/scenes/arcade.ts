/** Recreativos: a hall full of cabinets playing to themselves, and one person about to beat the record. */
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
import { paintShadow, paintSide, paintStanding, type Figure } from './figures.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#0c0718')
const PINK = hex('#ff4fa3')
const CYAN = hex('#3fe0e8')
const YELLOW = hex('#ffd45e')
const VIOLET = hex('#8a5cff')
const LIME = hex('#9be86a')
const CREAM = hex('#fff0dc')

const PLAYER: Figure = {
  skin: hex('#d99a6e'),
  hair: hex('#3a2030'),
  top: hex('#3f5fae'),
  trousers: hex('#3a3358'),
  shoes: hex('#f3e6cf'),
  style: 'curly',
}
const FRIEND: Figure = {
  skin: hex('#eeb48c'),
  hair: hex('#b5533c'),
  top: hex('#e0a63f'),
  trousers: hex('#57406e'),
  shoes: hex('#ff8a7a'),
  style: 'bun',
}

const bitmap = (p: Pixels, x: number, y: number, rows: readonly string[], color: Color, size = 1) => {
  rows.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c === '#') rect(p, x + dx * size, y + dy * size, size, size, color)
  }))
}

const ROVER = ['..#..', '.###.', '#####', '#.#.#']
const BUG = ['#...#', '.###.', '##.##', '.###.', '#...#']
const HERO = ['.##.', '.##.', '####', '.##.', '#..#']
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
}

/** A w×h screen with its game running. Every game is made up. */
const paintGame = (out: Pixels, x: number, y: number, w: number, h: number, kind: number, t: number) => {
  const put = (dx: number, dy: number, dw: number, dh: number, color: Color) => {
    const x0 = Math.max(0, Math.round(dx))
    const y0 = Math.max(0, Math.round(dy))
    const x1 = Math.min(w, Math.round(dx) + dw)
    const y1 = Math.min(h, Math.round(dy) + dh)
    if (x1 > x0 && y1 > y0) rect(out, x + x0, y + y0, x1 - x0, y1 - y0, color)
  }
  const art = (dx: number, dy: number, rows: readonly string[], color: Color) =>
    rows.forEach((row, ry) => [...row].forEach((c, rx) => c === '#' && put(dx + rx, dy + ry, 1, 1, color)))

  if (kind === 0) {
    // A ship dodging bugs
    put(0, 0, w, h, hex('#0a0c2a'))
    for (let i = 0; i < 14; i++) put((i * 17) % w, (i * 11 + t * (3 + (i % 3) * 2)) % h, 1, 1, i % 3 === 0 ? CREAM : hex('#5a63a8'))
    for (let i = 0; i < 4; i++) art(3 + i * 9 + Math.sin(t * 0.8 + i) * 2, 4 + (i % 2) * 6 + Math.sin(t * 0.5 + i * 2) * 2, BUG, i % 2 === 0 ? PINK : LIME)
    const sx = w / 2 - 2 + Math.sin(t * 0.6) * (w / 2 - 5)
    art(sx, h - 6, ROVER, CYAN)
    const shot = (t * 14) % (h - 6)
    put(sx + 2, h - 7 - shot, 1, 3, YELLOW)
  } else if (kind === 1) {
    // Driving towards the sun
    for (let dy = 0; dy < h / 2; dy++) put(0, dy, w, 1, mix(hex('#3b1d6e'), hex('#ff7a8a'), dy / (h / 2)))
    for (let dy = -6; dy <= 0; dy++) {
      const half = Math.round(Math.sqrt(36 - dy * dy))
      put(w / 2 - half, h / 2 + dy, half * 2, 1, dy % 2 === 0 ? YELLOW : hex('#ffab6e'))
    }
    const bend = Math.sin(t * 0.3) * 6
    for (let dy = Math.round(h / 2); dy < h; dy++) {
      const k = (dy - h / 2) / (h / 2)
      const stripe = Math.floor(6 / (k + 0.16) + t * 5) % 2 === 0
      const mid = w / 2 + bend * (1 - k) ** 2
      const half = 2 + k * w * 0.42
      put(0, dy, w, 1, stripe ? hex('#2e6e5c') : hex('#275c52'))
      put(mid - half, dy, Math.round(half * 2), 1, hex('#3c3552'))
      put(mid - half - 1, dy, 2, 1, stripe ? CREAM : PINK)
      put(mid + half, dy, 2, 1, stripe ? CREAM : PINK)
      if (stripe) put(mid, dy, 1, 1, CREAM)
    }
    const car = w / 2 - 4 + Math.sin(t * 0.3 + 0.6) * 4
    put(car, h - 7, 9, 3, hex('#e8453c'))
    put(car + 1, h - 9, 7, 2, hex('#ff8a6a'))
    put(car, h - 4, 2, 2, INK)
    put(car + 7, h - 4, 2, 2, INK)
  } else if (kind === 2) {
    // Jumping over things
    put(0, 0, w, h, hex('#5fb8e0'))
    put(0, h - 12, w, 7, hex('#8fd6d0'))
    const run = t * 7
    for (let i = 0; i < 3; i++) put(((i * 17 - run * 0.3) % (w + 10) + w + 10) % (w + 10) - 8, 4 + i * 3, 8, 2, CREAM)
    put(0, h - 5, w, 5, hex('#8a4f3a'))
    put(0, h - 5, w, 1, LIME)
    for (let i = 0; i < 3; i++) {
      const at = ((i * 19 - run) % 57 + 57) % 57 - 8
      if (i === 1) put(at, h - 12, 6, 7, hex('#3f9a5a'))
      else put(at, h - 15, 8, 3, hex('#d98a4a'))
      put(at + 2, h - 19 - (i % 2) * 3, 2, 3, YELLOW)
    }
    const jump = Math.max(0, Math.sin(t * 2.1)) * 9
    art(7, h - 10 - jump, HERO, hex('#d8433a'))
  } else if (kind === 3) {
    // Bubbles pile up
    put(0, 0, w, h, hex('#1c1440'))
    const colors = [PINK, CYAN, YELLOW, LIME, VIOLET]
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col * 5 < w; col++) {
        const bx = col * 5 + (row % 2) * 2
        const color = colors[(col * 3 + row * 2 + (col ^ row)) % 5]!
        put(bx, row * 5 + 1, 4, 4, color)
        put(bx + 1, row * 5 + 2, 1, 1, CREAM)
      }
    }
    const aim = Math.sin(t * 0.7) * 0.8
    for (let k = 3; k < 12; k += 3) put(w / 2 + Math.sin(aim) * k, h - 3 - Math.cos(aim) * k, 1, 1, CREAM)
    put(w / 2 - 2, h - 4, 4, 4, colors[Math.floor(t / 4) % 5]!)
  } else if (kind === 4) {
    // Two fencers
    put(0, 0, w, h, hex('#3a1f4e'))
    put(0, h - 11, w, 5, hex('#6b3560'))
    put(0, h - 6, w, 6, hex('#a5563f'))
    put(2, 2, w / 2 - 4, 2, YELLOW)
    put(w / 2 + 2, 2, Math.round((w / 2 - 4) * (0.5 + Math.sin(t * 0.2) * 0.3)), 2, YELLOW)
    const step = Math.sin(t * 1.1) * 2
    for (const [at, color, way] of [[w / 2 - 8 + step, CREAM, 1], [w / 2 + 7 + step, CYAN, -1]] as const) {
      const lunge = Math.sin(t * 2.3 + way) > 0.5 ? 2 : 0
      put(at - 1, h - 16, 3, 3, hex('#e2a07a'))
      put(at - 1, h - 13, 3, 5, color)
      put(at - 2, h - 8, 1, 3, color)
      put(at + 2, h - 8, 1, 3, color)
      for (let k = 2; k < 8; k++) put(at + (k + lunge) * way, h - 12 - Math.round(k * 0.3), 1, 1, hex('#dfe6f2'))
    }
  } else {
    // High scores
    put(0, 0, w, h, hex('#10102c'))
    put(w / 2 - 9, 2, 18, 2, YELLOW)
    const shown = Math.min(6, Math.floor((t % 24) * 1.2))
    for (let i = 0; i < 6; i++) {
      if (i > shown) break
      const color = [PINK, CYAN, LIME, YELLOW, VIOLET, CREAM][i]!
      put(4, 7 + i * 4, 2, 2, color)
      for (let k = 0; k < 3; k++) put(9 + k * 4, 7 + i * 4, 3, 2, color)
      put(w - 12 + (i > 2 ? 2 : 0), 7 + i * 4, 8 - (i > 2 ? 2 : 0), 2, CREAM)
    }
  }
  // Curved glass
  for (let k = 0; k < 7; k++) tint(out, x + 2 + k, y + 7 - k, CREAM, 0.16)
  for (const [dx, dy] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]] as const) rect(out, x + dx, y + dy, 1, 1, INK)
}

interface Cabinet {
  x: number
  w: number
  tall: number
  body: Color
  trim: Color
  game: number
}

const screenOf = ({ x, w, tall }: Cabinet, floor: number) => ({
  x: Math.round(x - w / 2 + 6),
  y: floor - tall + 17,
  w: w - 12,
  h: Math.round((w - 12) * 0.86),
})

const paintCabinet = (p: Pixels, cabinet: Cabinet, floor: number) => {
  const { x, w, tall, body, trim, game } = cabinet
  const left = Math.round(x - w / 2)
  const top = floor - tall
  const screen = screenOf(cabinet, floor)
  const panel = screen.y + screen.h + 4
  const dark = mix(body, INK, 0.45)
  rect(p, left, top, w, tall, body)
  rect(p, left, top, 2, tall, mix(body, trim, 0.6))
  rect(p, left + w - 2, top, 2, tall, mix(body, INK, 0.3))
  // Marquee, lit from inside
  rect(p, left - 1, top - 2, w + 2, 15, INK)
  rect(p, left + 1, top, w - 2, 11, trim)
  rect(p, left + 1, top, w - 2, 3, mix(trim, CREAM, 0.5))
  const rng = createRng(game * 31 + 5)
  for (let dx = 5; dx < w - 9; ) {
    const length = 3 + Math.floor(rng() * 5)
    rect(p, left + dx, top + 4, Math.min(length, w - 8 - dx), 5, mix(trim, INK, 0.72))
    dx += length + 2
  }
  // Screen surround
  rect(p, screen.x - 3, screen.y - 3, screen.w + 6, screen.h + 6, INK)
  rect(p, screen.x - 1, screen.y - 1, screen.w + 2, screen.h + 2, hex('#2a2340'))
  // Control panel sticks out
  poly(p, [[left, panel], [left + w, panel], [left + w + 3, panel + 9], [left - 3, panel + 9]], mix(body, CREAM, 0.16))
  rect(p, left - 3, panel + 9, w + 6, 3, dark)
  const stick = left + Math.round(w * 0.28)
  rect(p, stick, panel - 1, 1, 5, INK)
  disc(p, stick, panel - 2, 2, game % 2 === 0 ? PINK : YELLOW)
  for (let i = 0; i < 3; i++) {
    rect(p, left + Math.round(w * 0.52) + i * 5, panel + 3 + (i % 2), 3, 2, [CYAN, YELLOW, PINK][(i + game) % 3]!)
  }
  // Side art on the front, and the coin door
  const low = panel + 12
  const height = floor - low
  rect(p, left + 2, low, w - 4, height, dark)
  poly(p, [[left + 2, low + 4], [left + w - 2, low + height * 0.45], [left + w - 2, low + height * 0.62], [left + 2, low + 12]], mix(body, trim, 0.5))
  const door = Math.round(x - 8)
  rect(p, door, floor - 25, 17, 17, INK)
  rect(p, door + 1, floor - 24, 15, 15, hex('#2b2640'))
  for (const dx of [4, 10]) {
    rect(p, door + dx, floor - 21, 3, 4, hex('#ff5a4a'))
    rect(p, door + dx, floor - 21, 3, 1, hex('#ffc0a0'))
  }
  rect(p, door + 4, floor - 14, 9, 3, hex('#171327'))
  rect(p, left + 1, floor - 3, w - 2, 3, INK)
}

/** A bent neon tube: dark support, colored gas and a hot core. */
const tube = (p: Pixels, points: readonly (readonly [number, number])[], color: Color) => {
  points.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = points[i]!
    line(p, x0, y0, x1, y1, 2, color)
  })
  points.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = points[i]!
    line(p, x0 - 0.5, y0 - 0.5, x1 - 0.5, y1 - 0.5, 1, mix(color, hex('#ffffff'), 0.6))
  })
}

export const createArcade: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.75)
  const cx = Math.round(w / 2)

  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#0b0719', '#160c2e', '#25103f', '#3a1550'], 12)
  // Panels on the wall, and the ceiling grid on tall windows
  for (let x = (cx % 58) - 29; x < w; x += 58) rect(room, x, 0, 1, floor, hex('#150a2b'))
  const rail = Math.round(Math.max(9, floor - 168))
  rect(room, 0, rail, w, 5, INK)
  rect(room, 0, rail + 1, w, 1, hex('#3a1f5c'))

  // ── Cabinets ──
  const main: Cabinet = { x: cx - 8, w: 54, tall: 122, body: hex('#3b2a86'), trim: YELLOW, game: 1 }
  const row: Cabinet[] = [main]
  const looks = [
    [hex('#7a2460'), CYAN, 0],
    [hex('#1f5a78'), PINK, 2],
    [hex('#6b2f2c'), LIME, 4],
    [hex('#2c5f52'), YELLOW, 3],
    [hex('#4a2a7c'), PINK, 5],
    [hex('#25406e'), LIME, 0],
  ] as const
  for (const side of [-1, 1]) {
    let edge = side === -1 ? main.x - 27 : main.x + 27
    // The claw machine takes the first place on the right
    if (side === 1) edge += 62
    for (let i = 0; i < 6; i++) {
      const [body, trim, game] = looks[(i * 2 + (side === 1 ? 1 : 0)) % 6]!
      const width = 40 + ((i + (side === 1 ? 1 : 0)) % 2) * 4
      row.push({ x: edge + side * (7 + width / 2), w: width, tall: 98 + ((i * 3) % 2) * 6, body, trim, game })
      edge += side * (7 + width)
    }
  }
  const visible = row.filter(({ x, w: cw }) => x + cw / 2 > -4 && x - cw / 2 < w + 4)

  // ── Neon on the wall ──
  const signY = Math.min(Math.round((rail + floor - 122) / 2) - 6, floor - 143)
  const word = cx - 61
  glow(room, word + 32, signY + 7, 78, 44, PINK, 0.42)
  for (const [i, letter] of [...'PLAY'].entries()) {
    bitmap(room, word + i * 17 + 1, signY + 1, LETTERS[letter]!, hex('#5a1648'), 2)
    bitmap(room, word + i * 17, signY, LETTERS[letter]!, PINK, 2)
    LETTERS[letter]!.forEach((cells, dy) => [...cells].forEach((c, dx) => {
      if (c === '#') rect(room, word + i * 17 + dx * 2, signY + dy * 2, 1, 1, hex('#ffd3e6'))
    }))
  }
  // Bolt, triangle and wave
  const bolt = cx + 62
  glow(room, bolt, signY + 8, 46, 40, CYAN, 0.36)
  tube(room, [[bolt + 4, signY - 6], [bolt - 6, signY + 9], [bolt + 1, signY + 9], [bolt - 4, signY + 23], [bolt + 9, signY + 4], [bolt + 2, signY + 4], [bolt + 4, signY - 6]], CYAN)
  for (const [at, color] of [[cx - 146, YELLOW], [cx + 150, VIOLET], [cx - 236, CYAN], [cx + 240, PINK]] as const) {
    glow(room, at, signY + 12, 44, 38, color, 0.32)
    if (at < cx) tube(room, [[at - 15, signY + 21], [at, signY - 4], [at + 15, signY + 21], [at - 15, signY + 21]], color)
    else tube(room, [[at - 22, signY + 14], [at - 11, signY + 3], [at, signY + 14], [at + 11, signY + 3], [at + 22, signY + 14]], color)
  }
  // Tall windows get hanging lamps too
  if (rail > 60) {
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * 50
      const y = rail - 30 - Math.abs(i) * 9
      rect(room, x, 0, 1, y, INK)
      glow(room, x, y + 6, 40, 42, i % 2 === 0 ? PINK : CYAN, 0.35)
      disc(room, x, y + 6, 8, i % 2 === 0 ? hex('#ff8ac0') : hex('#8af0f2'))
      disc(room, x - 2, y + 4, 3, CREAM)
    }
  }

  // ── Carpet: confetti in perspective ──
  const tones = ['#2c1a5c', '#23154c', '#190f3a', '#110a29', '#0b071b'].map(hex)
  for (let y = floor; y < h; y++) {
    const depth = 46 / (y - floor + 46)
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) {
      const tone = tones[clamp(Math.floor(k * 4.4 + dither(x, y)), 0, 4)]!
      const u = (x - cx) * depth
      const v = (1 - depth) * 150
      const col = Math.floor(u / 15)
      const line_ = Math.floor(v / 11)
      const fu = u / 15 - col - 0.5
      const fv = v / 11 - line_ - 0.5
      const shape = Math.floor(noise(col * 5.3, line_ * 7.7, 61) * 5)
      const hue = [PINK, CYAN, YELLOW, VIOLET, LIME][Math.floor(noise(col * 3.1, line_ * 4.3, 62) * 4.99)]!
      const inside =
        shape === 0 ? Math.abs(fv - Math.sin(fu * 14) * 0.16) < 0.09 && Math.abs(fu) < 0.36 :
        shape === 1 ? fv > -0.26 && fv < 0.26 && Math.abs(fu) < (fv + 0.26) * 0.55 :
        shape === 2 ? Math.abs(Math.hypot(fu, fv) - 0.25) < 0.08 :
        shape === 3 ? Math.abs(fu - fv) < 0.09 && Math.abs(fu) < 0.3 :
        Math.hypot(fu, fv) < 0.11
      room.data[y * w + x] = inside ? mix(hue, tone, 0.35 + k * 0.6) : tone
    }
  }
  for (const { x, w: cw } of visible) paintShadow(room, Math.round(x), floor + 1, Math.round(cw / 2) + 3, 0.5)
  for (const cabinet of visible) {
    paintCabinet(room, cabinet, floor)
    glow(room, cabinet.x, floor + 10, cabinet.w * 0.8, 26, cabinet.trim, 0.22, floor)
  }

  // ── Claw machine ──
  const claw = main.x + 27 + 35
  const clawTop = floor - 108
  const glass = { x: claw - 22, y: clawTop + 16, w: 45, h: 52 }
  rect(room, claw - 27, clawTop - 2, 55, 110, INK)
  rect(room, claw - 26, clawTop, 53, 107, hex('#c73a6e'))
  rect(room, claw - 26, clawTop, 2, 107, hex('#ff8ab0'))
  rect(room, claw + 24, clawTop, 3, 107, hex('#8a2450'))
  rect(room, claw - 23, clawTop + 2, 47, 11, CREAM)
  for (let i = 0; i < 5; i++) poly(room, [[claw - 17 + i * 9, clawTop + 4], [claw - 13 + i * 9, clawTop + 7], [claw - 17 + i * 9, clawTop + 11], [claw - 20 + i * 9, clawTop + 7]], [PINK, hex('#3fa8c8'), YELLOW][i % 3]!)
  rect(room, glass.x - 1, glass.y - 1, glass.w + 2, glass.h + 2, INK)
  for (let y = glass.y; y < glass.y + glass.h; y++) {
    for (let x = glass.x; x < glass.x + glass.w; x++) {
      room.data[y * w + x] ??= 0
      if (x >= 0 && x < w) room.data[y * w + x] = (y - glass.y) / glass.h > dither(x, y) ? hex('#5a4a8c') : hex('#8fb8d8')
    }
  }
  rect(room, claw - 24, glass.y + glass.h + 3, 49, 9, hex('#e8608c'))
  rect(room, claw - 24, glass.y + glass.h + 3, 49, 1, CREAM)
  rect(room, claw - 11, glass.y + glass.h + 1, 1, 4, INK)
  disc(room, claw - 11, glass.y + glass.h, 2, YELLOW)
  rect(room, claw + 4, glass.y + glass.h + 6, 5, 3, LIME)
  rect(room, claw - 18, floor - 21, 18, 13, INK)
  rect(room, claw - 17, floor - 20, 16, 5, hex('#4a2040'))

  const toys = createPixels(w, h)
  const pile = createRng(17)
  const toyColors = ['#ffb45e', '#7fd6c8', '#ff8ab0', '#c9a0ff', '#fff0dc', '#8fd06a'].map(hex)
  for (let i = 0; i < 17; i++) {
    const x = glass.x + 4 + pile() * (glass.w - 9)
    const y = glass.y + glass.h - 3 - pile() * 8 - (1 - Math.abs(x - claw) / 24) * 6
    const color = toyColors[i % 6]!
    for (const side of [-1, 1]) {
      if (i % 3 === 0) rect(toys, x + side * 3 - 0.5, y - 7, 2, 4, color)
      else disc(toys, x + side * 3, y - 4, 1, mix(color, INK, 0.12))
    }
    disc(toys, x, y, 4, mix(color, INK, 0.28))
    disc(toys, x, y - 1, 3, color)
    rect(toys, x - 2, y - 2, 1, 1, INK)
    rect(toys, x + 1, y - 2, 1, 1, INK)
    rect(toys, x, y, 1, 1, hex('#d8605a'))
  }
  // Only what fits behind the glass
  toys.data.forEach((color, i) => {
    const y = Math.floor(i / w)
    const x = i - y * w
    if (color !== 0 && (x < glass.x || x >= glass.x + glass.w || y >= glass.y + glass.h)) toys.data[i] = 0
  })

  const player = main.x
  const ground = floor + 11
  return {
    paint(out, t) {
      out.data.set(room.data)
      for (const [i, cabinet] of visible.entries()) {
        const screen = screenOf(cabinet, floor)
        paintGame(out, screen.x, screen.y, screen.w, screen.h, cabinet.game, t + i * 4.7)
        glow(out, cabinet.x, screen.y + screen.h / 2, cabinet.w * 0.95, 34, cabinet.trim, 0.13 + Math.sin(t * 0.6 + i * 1.9) * 0.02)
      }

      // The claw wanders, goes down, and comes back with nothing
      const cycle = t % 22
      const drop = clamp(Math.min(cycle - 11, 18 - cycle) * 0.45) * 21
      const at = Math.round(claw + Math.sin(Math.min(cycle, 11) * 0.57) * 13)
      rect(out, glass.x, glass.y + 2, glass.w, 1, INK)
      rect(out, at - 3, glass.y + 2, 7, 3, hex('#dfe6f2'))
      rect(out, at, glass.y + 5, 1, 3 + drop, hex('#dfe6f2'))
      const grip = drop > 19 ? 2 : 4
      const hook = glass.y + 8 + drop
      rect(out, at - 2, hook, 5, 2, hex('#dfe6f2'))
      for (const side of [-1, 1]) {
        line(out, at + side * 2, hook + 1, at + side * grip, hook + 4, 1, hex('#dfe6f2'))
        line(out, at + side * grip, hook + 4, at + side * (grip - 1), hook + 7, 1, hex('#dfe6f2'))
      }
      overlay(out, toys)
      for (let k = 0; k < 15; k++) {
        tint(out, glass.x + 3 + k, glass.y + 19 - k, CREAM, 0.3)
        tint(out, glass.x + 4 + k, glass.y + 22 - k, CREAM, 0.2)
      }

      // Somebody waiting for a turn, with a soda
      const friend = main.x - 42
      const sip = clamp(Math.min((t % 17) - 11, 15.5 - (t % 17)) * 1.4)
      paintShadow(out, friend, ground + 1, 12, 0.5)
      paintSide(out, friend, ground + 1, FRIEND, { hand: [12 - sip * 2, 9 - sip * 15], farHand: [5, 21], nod: Math.sin(t * 1.9) > 0.7 ? 1 : 0 })
      const cupX = friend + 12 - Math.round(sip * 2)
      const cupY = ground + 1 - 62 + 9 - Math.round(sip * 15)
      rect(out, cupX, cupY - 6, 6, 9, hex('#e8453c'))
      rect(out, cupX, cupY - 6, 2, 9, hex('#ff9a8a'))
      rect(out, cupX - 1, cupY - 7, 8, 1, CREAM)
      rect(out, cupX + 3, cupY - 11, 1, 4, CREAM)

      // The one playing sways with the curves of the road
      const lean = Math.round(Math.sin(t * 0.3 + 0.6) * 1.4)
      const tap = Math.sin(t * 7) > 0.5 && Math.sin(t * 0.6) > -0.3 ? 1 : 0
      paintShadow(out, player, ground, 15, 0.5)
      paintStanding(out, player + lean, ground, PLAYER, {
        back: true,
        nod: Math.sin(t * 1.4) > 0.8 ? 1 : 0,
        hands: [[-15 - lean, -7], [14 - lean, -7 + tap]],
        rim: hex('#ffc0a8'),
      })
      // Backpack
      rect(out, player + lean - 8, ground - 60, 17, 21, hex('#d8506e'))
      rect(out, player + lean - 7, ground - 62, 15, 2, hex('#ff8aa0'))
      rect(out, player + lean - 6, ground - 50, 13, 9, hex('#a83556'))
      rect(out, player + lean - 1, ground - 50, 3, 2, YELLOW)
      ellipse(out, player + lean, ground - 64, 3, 1, hex('#a83556'))
      glow(out, main.x, floor - 84, 46, 40, hex('#ffb08a'), 0.16)
    },
  }
}
