/** Oficina: a product team on a clear morning, high above the city. */
import {
  createClouds,
  createPixels,
  createRng,
  disc,
  dither,
  gradient,
  hex,
  lightning,
  mix,
  overlay,
  paintFlash,
  paintRain,
  rect,
  scroll,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBack, paintShadow, paintSide, type Figure } from './figures.ts'
import { paintSteam } from './props.ts'
import { paintBoards } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const WALL = hex('#d8cfc4')
const WALL_SHADE = hex('#b9aea8')
const FRAME = hex('#2f4058')
const DESK = hex('#e6c79c')
const DESK_EDGE = hex('#a97c56')
const INK = hex('#1b2436')
const LEAVES = ['#2f6b57', '#47906b', '#7bb87a'].map(hex)
const NOTES = ['#ffd166', '#ef8f6b', '#7fc8b8', '#c9a0dc'].map(hex)

const TEAM: readonly Figure[] = [
  { skin: hex('#eeb48c'), hair: hex('#a5532f'), top: hex('#3f6f9c'), trousers: hex('#39406b'), shoes: WALL, style: 'beard', headphones: true },
  { skin: hex('#9a5f45'), hair: hex('#2a1a22'), top: hex('#e0a63f'), trousers: hex('#39406b'), shoes: WALL, style: 'curly' },
  { skin: hex('#e2a07a'), hair: hex('#3a2434'), top: hex('#c9584c'), trousers: hex('#39406b'), shoes: WALL, style: 'long' },
]
const LEAD: Figure = { skin: hex('#d99a6e'), hair: hex('#2b2030'), top: hex('#4f7f74'), trousers: hex('#3c4663'), shoes: hex('#f3e6cf'), style: 'beard', glasses: true }

/** A rocket: this is where things ship. */
const ROCKET = ['....#....', '...###...', '..##.##..', '..##.##..', '..#####..', '.#######.', '##.###.##', '#..###..#', '...o.o...', '....o....']

const CODE = ['#7fb2ff', '#ffd580', '#8fe0b0', '#ff9a8a', '#d6deeb'].map(hex)

/** What is on each screen: an editor, a design file and a dashboard. */
const paintScreen = (out: Pixels, x: number, y: number, w: number, h: number, kind: number, t: number) => {
  if (kind === 0) {
    rect(out, x, y, w, h, hex('#16203a'))
    rect(out, x, y, 9, h, hex('#1f2c4c'))
    for (let i = 0; i < h / 4 - 1; i++) rect(out, x + 2, y + 3 + i * 4, 3 + ((i * 7) % 4), 1, hex('#51658f'))
    const typed = t * 5
    const scrolled = Math.floor(typed / 30)
    const rows = Math.floor((h - 3) / 3)
    for (let i = 0; i < rows; i++) {
      const n = i + scrolled
      const indent = [0, 2, 4, 4, 6, 2, 0, 2][n % 8]!
      const full = 8 + ((n * 13) % (w - 30))
      const length = i === rows - 1 ? Math.min(full, typed % 30) : full
      for (let k = 0; k < length; k++) if ((k + n) % 6 !== 5) rect(out, x + 12 + indent + k, y + 2 + i * 3, 1, 1, CODE[(Math.floor((k + n) / 6) * 3 + n) % 5]!)
    }
  } else if (kind === 1) {
    rect(out, x, y, w, h, hex('#e9eef5'))
    rect(out, x, y, w, 3, hex('#2f4058'))
    rect(out, x + w - 11, y + 3, 11, h - 3, hex('#cfd8e4'))
    for (let i = 0; i < 5; i++) rect(out, x + w - 9, y + 6 + i * 5, 7, 2, i === 1 ? hex('#ef8f6b') : hex('#a3b1c4'))
    for (const [dx, dy, dw, dh, color] of [[5, 7, 14, 21, '#ffffff'], [22, 7, 14, 21, '#ffffff'], [39, 7, 12, 21, '#ffffff'], [6, 8, 12, 7, '#7fc8b8'], [23, 8, 12, 12, '#ef8f6b'], [40, 8, 10, 5, '#ffd166']] as const) {
      if (dx + dw < w - 11) rect(out, x + dx, y + dy, dw, dh, hex(color))
    }
    for (let i = 0; i < 3; i++) for (const dx of [7, 24]) rect(out, x + dx, y + 21 + i * 2, 9 - i * 2, 1, hex('#a3b1c4'))
    const px = x + 20 + Math.sin(t * 0.7) * 14
    const py = y + 15 + Math.sin(t * 0.43 + 1) * 7
    poly(out, [[px, py], [px + 4, py + 3], [px + 1, py + 5]], INK)
  } else {
    rect(out, x, y, w, h, hex('#1d2a44'))
    for (let i = 0; i < 3; i++) {
      rect(out, x + 3 + i * 19, y + 3, 16, 7, hex('#2c3d61'))
      rect(out, x + 5 + i * 19, y + 5, 8 + i, 2, [hex('#8fe0b0'), hex('#ffd580'), hex('#7fb2ff')][i]!)
    }
    for (let i = 3; i < w - 3; i++) {
      const v = Math.sin((i + Math.floor(t * 2)) * 0.19) * 3 + Math.sin((i + Math.floor(t * 2)) * 0.07) * 4 + i * 0.1
      const top = Math.round(y + h - 11 - v)
      rect(out, x + i, top, 1, y + h - 2 - top, hex('#2b4d73'))
      rect(out, x + i, top, 1, 1, hex('#7fd6ff'))
    }
  }
}

export const createOffice: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.74)
  const cx = Math.round(w / 2)
  const gap = Math.round(Math.min(84, w * 0.31))
  const middle = cx - Math.round(Math.min(46, Math.max(0, w - 300) * 0.4))
  const desk = floor - 8
  const top = Math.round(Math.max(24, h * 0.1))
  const edge = middle + Math.round(gap * 1.5) + 8

  const sky = createPixels(w, h)
  gradient(sky, 0, floor, ['#4d94cc', '#79b9de', '#aad9e8', '#dcefe9', '#f8ecd2'], 16)
  const clouds = createClouds(w, 70, 82, 0.4, (y, density) => (density > 0.09 || y < 20 ? hex('#ffffff') : hex('#d8ecf3')))
  const city = createPixels(w, h)
  const rng = createRng(12)
  for (const [color, light, min, max, width] of [['#9fc8dc', '#c3e0ea', 40, 92, 20], ['#6f9fc0', '#a7d0e2', 20, 74, 26], ['#4c7799', '#8dbad2', 8, 44, 32]] as const) {
    for (let x = -8; x < w; ) {
      const bw = width + Math.floor(rng() * 16)
      const bh = Math.round((min + rng() * (max - min)) * Math.max(1, h / 300)) + 18
      rect(city, x, floor - bh, bw, bh, hex(color))
      rect(city, x, floor - bh, 2, bh, hex(light))
      if (rng() < 0.35) rect(city, x + bw / 2, floor - bh - 9, 1, 9, hex(color))
      for (let y = floor - bh + 4; y < floor; y += 5) for (let wx = x + 5; wx < x + bw - 3; wx += 4) if (rng() < 0.72) rect(city, wx, y, 2, 2, mix(hex(color), hex(light), 0.55))
      x += bw + Math.floor(rng() * 5)
    }
  }

  // ── Room ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#8f8a93', '#c5bcb6', '#d8cfc4', '#d8cfc4'], 10)
  rect(room, 0, top - 4, edge, floor - top + 4, FRAME)
  rect(room, 0, top, edge - 3, floor - top - 6, 0)
  for (let x = middle + Math.round(gap / 2); x < edge; x += gap) rect(room, x - 1, top, 3, floor - top, FRAME)
  for (let x = middle - Math.round(gap / 2); x > -gap; x -= gap) rect(room, x - 1, top, 3, floor - top, FRAME)
  for (let y = floor - 130; y > top + 12; y -= 64) rect(room, 0, y, edge, 1, FRAME)
  // Ceiling tracks
  for (const y of [7, 15]) rect(room, 0, y, w, 1, hex('#77737f'))
  rect(room, 0, floor - 4, w, 4, hex('#efe6da'))
  rect(room, 0, floor - 4, edge, 1, hex('#ffffff'))
  paintBoards(room, floor, ['#b98d63', '#9a6f50', '#6f4d42', '#473238', '#2b2029', '#1c1620'], 7)
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < edge + 60; x++) {
      const at = (((x - middle - gap / 2 - (y - floor) * 1.2) % gap) + gap) % gap
      if (at > 5 && x < edge + (y - floor) && (1 - k * 1.3) * 0.8 > dither(x, y)) tint(room, x, y, hex('#fff0cc'), 0.34)
    }
  }

  // The wall with the logo and the board
  const boardX = edge + 10
  const boardY = floor - 120
  const logoX = boardX + 26
  ROCKET.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== '.') rect(room, logoX + dx * 2, boardY - 32 + dy * 2, 2, 2, c === 'o' ? hex('#ef8f6b') : FRAME)
  }))
  rect(room, boardX - 1, boardY - 1, 74, 48, hex('#8f8a93'))
  rect(room, boardX, boardY, 72, 46, hex('#f7f6f2'))
  for (const dx of [18, 36, 54]) rect(room, boardX + dx, boardY + 3, 1, 40, hex('#cbd0d8'))
  for (let col = 0; col < 4; col++) {
    rect(room, boardX + 4 + col * 18, boardY + 4, 10, 2, hex('#77839a'))
    for (let i = 0; i < [4, 2, 3, 3][col]!; i++) {
      const color = NOTES[(col * 2 + i) % 4]!
      rect(room, boardX + 4 + col * 18 + (i % 2), boardY + 9 + i * 8, 8, 7, color)
      rect(room, boardX + 5 + col * 18 + (i % 2), boardY + 11 + i * 8, 5, 1, mix(color, INK, 0.4))
    }
  }
  rect(room, boardX + 8, boardY + 46, 30, 2, hex('#8f8a93'))
  for (const [dx, color] of [[10, '#c9584c'], [17, '#3f6f9c'], [24, '#47906b']] as const) rect(room, boardX + dx, boardY + 45, 5, 1, hex(color))

  // Tall plant in the corner
  const plantX = middle - Math.round(gap * 1.5) - 12
  const plant = createPixels(w, h)
  const leaves = createRng(4)
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * (0.1 + (i / 12) * 0.8)
    const reach = 34 + leaves() * 26
    const ex = plantX + Math.cos(a) * reach * 0.62
    const ey = floor - 16 + Math.sin(a) * reach
    line(plant, plantX, floor - 14, ex, ey, 1, LEAVES[0]!)
    ellipse(plant, ex, ey, 8, 5, LEAVES[i % 3]!)
    line(plant, ex - 6, ey + 2, ex + 6, ey - 2, 1, LEAVES[0]!)
  }
  poly(plant, [[plantX - 11, floor - 17], [plantX + 12, floor - 17], [plantX + 9, floor + 5], [plantX - 8, floor + 5]], hex('#efe6da'))
  poly(plant, [[plantX + 5, floor - 17], [plantX + 12, floor - 17], [plantX + 9, floor + 5], [plantX + 4, floor + 5]], WALL_SHADE)

  // ── Desks ──
  const seats = [middle - gap, middle, middle + gap]
  const half = Math.round(gap / 2)
  const desks = createPixels(w, h)
  const screenW = Math.min(62, gap - 12)
  const screenH = 32
  const screenY = desk - 46
  for (const x of seats) {
    rect(desks, x - 4, desk - 15, 9, 13, hex('#8d99aa'))
    rect(desks, x - 11, desk - 3, 23, 2, hex('#aeb9c7'))
    rect(desks, x - screenW / 2 - 2, screenY - 2, screenW + 4, screenH + 4, INK)
    rect(desks, x - screenW / 2 - 2, screenY - 2, screenW + 4, 1, hex('#4a5a75'))
  }
  rect(desks, seats[0]! - half, desk - 1, gap * 3, 4, DESK)
  rect(desks, seats[0]! - half, desk - 1, gap * 3, 1, hex('#fbe6c4'))
  rect(desks, seats[0]! - half, desk + 3, gap * 3, 2, DESK_EDGE)
  for (let i = 0; i <= 3; i++) {
    const x = seats[0]! - half + i * gap + (i === 0 ? 3 : i === 3 ? -6 : -1)
    rect(desks, x, desk + 5, 3, floor + 12 - desk - 5, hex('#f4efe6'))
    rect(desks, x + 2, desk + 5, 1, floor + 12 - desk - 5, WALL_SHADE)
  }
  // Mugs, a small cactus, a rubber duck
  const mug = seats[0]! + half - 9
  rect(desks, mug, desk - 7, 6, 6, hex('#ef8f6b'))
  rect(desks, mug + 6, desk - 6, 1, 3, hex('#ef8f6b'))
  const cactus = seats[1]! + half - 8
  rect(desks, cactus - 2, desk - 6, 7, 5, hex('#c9705a'))
  rect(desks, cactus, desk - 14, 3, 8, LEAVES[1]!)
  rect(desks, cactus - 3, desk - 12, 3, 2, LEAVES[1]!)
  rect(desks, cactus + 3, desk - 10, 3, 2, LEAVES[1]!)
  const duck = seats[2]! - half + 6
  ellipse(desks, duck, desk - 4, 4, 2, hex('#ffd166'))
  disc(desks, duck + 2, desk - 8, 2, hex('#ffd166'))
  rect(desks, duck + 5, desk - 8, 2, 1, hex('#ef8f6b'))

  const paintChair = (out: Pixels, x: number, y: number, color: Color) => {
    poly(out, [[x - 11, y - 24], [x - 8, y - 27], [x + 9, y - 27], [x + 12, y - 24], [x + 11, y + 1], [x - 10, y + 1]], color)
    rect(out, x - 8, y - 27, 17, 1, mix(color, hex('#ffffff'), 0.3))
    for (let dy = -22; dy < 0; dy += 4) rect(out, x - 8, y + dy, 17, 1, mix(color, INK, 0.25))
    rect(out, x - 12, y + 1, 25, 4, mix(color, INK, 0.35))
    rect(out, x - 1, y + 5, 3, 11, INK)
    line(out, x - 10, y + 19, x, y + 15, 2, INK)
    line(out, x + 11, y + 19, x + 1, y + 15, 2, INK)
    for (const dx of [-11, 0, 11]) rect(out, x + dx - 1, y + 19, 3, 3, INK)
  }

  const seatY = floor + 7
  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, top + 4, t * 1.2)
      if (weather > 0) for (let i = 0; i < floor * w; i++) out.data[i] = mix(out.data[i]!, hex('#7d93a8'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#ffffff'), floor)
      overlay(out, city)
      // Window cleaners
      const lift = middle - Math.round(gap * 0.98)
      const ly = Math.round(top + (floor - top) * 0.34 + Math.sin(t * 0.09) * 26)
      rect(out, lift - 16, 0, 1, ly, INK)
      rect(out, lift + 16, 0, 1, ly, INK)
      for (const [dx, color] of [[-6, '#ef8f6b'], [7, '#ffd166']] as const) {
        rect(out, lift + dx - 3, ly - 10, 7, 10, hex('#3f5f8c'))
        disc(out, lift + dx, ly - 13, 3, hex('#d99a6e'))
        rect(out, lift + dx - 3, ly - 17, 7, 3, hex(color))
        line(out, lift + dx + 2, ly - 8, lift + dx + 7, ly - 13 + Math.round(Math.sin(t * 2 + dx) * 3), 2, hex('#3f5f8c'))
      }
      rect(out, lift - 18, ly, 37, 5, hex('#c9584c'))
      rect(out, lift - 18, ly, 37, 1, hex('#ef8f6b'))
      paintRain(out, t, weather, hex('#eaf6ff'), floor)
      overlay(out, room)

      // The lead moves a card across the board
      const reach = Math.sin(t * 0.35)
      paintShadow(out, boardX + 30, floor + 6, 12)
      paintSide(out, boardX + 32, floor + 6, LEAD, { facing: -1, hand: [14 + reach * 3, -6 - reach * 4], farHand: [6, 20] })
      rect(out, boardX + 13 - reach * 3, floor + 6 - 70 - reach * 4, 7, 6, NOTES[1]!)

      overlay(out, plant)
      for (const x of seats) paintShadow(out, x, floor + 27, 18, 0.3)
      overlay(out, desks)
      seats.forEach((x, i) => paintScreen(out, Math.round(x - screenW / 2), screenY, screenW, screenH, i, t + i * 3))
      paintSteam(out, mug + 1, desk - 9, t, hex('#ffffff'), 10)
      seats.forEach((x, i) => {
        const time = t + i * 5.1
        const nod = i === 0 ? (Math.sin(time * 2.3) > 0.5 ? 1 : 0) : Math.sin(time * 0.6) > 0.8 ? 1 : 0
        const press = Math.sin(time * 0.5) > -0.4 ? Math.round(Math.sin(time * 10)) : 0
        const who = TEAM[i]!
        for (const side of [-1, 1]) line(out, x + side * 11, seatY - 20, x + side * 15, desk + 1 - (press === side ? 1 : 0), 5, mix(who.top, INK, side === -1 ? 0.2 : 0.05))
        // Legs under the desk, one foot tucked back
        for (const side of [-1, 1]) {
          const foot = seatY + (side === (i % 2 === 0 ? 1 : -1) ? 15 : 12)
          line(out, x + side * 7, seatY + 2, x + side * 8, foot - 4, 6, mix(who.trousers, INK, side === -1 ? 0.3 : 0.1))
          rect(out, x + side * 8 - 4, foot - 2, 8, 3, hex('#f3ece2'))
          rect(out, x + side * 8 - 4, foot + 1, 8, 1, hex('#8f8a93'))
        }
        paintBack(out, x, seatY, who, { nod, rim: hex('#e9f6ff') })
        paintChair(out, x, seatY, [hex('#4c6a8a'), hex('#5a7f78'), hex('#4c6a8a')][i]!)
      })

      // A robot vacuum minds its own business
      const span = w + 80
      const path = (t * 7) % (span * 2)
      const vx = Math.round((path < span ? path : span * 2 - path) - 40)
      const vy = floor + Math.round((h - floor) * 0.62)
      paintShadow(out, vx, vy + 2, 10, 0.5)
      ellipse(out, vx, vy, 9, 3, hex('#e8e4de'))
      ellipse(out, vx, vy - 1, 9, 2, hex('#ffffff'))
      rect(out, vx - 2, vy - 2, 5, 1, t % 2 < 1 ? hex('#7fd6a8') : hex('#4c8f78'))
    },
  }
}
