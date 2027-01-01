/** Tranvía: the 28 rattles down a steep street towards the river. */
import {
  clamp,
  createClouds,
  createPixels,
  createRng,
  disc,
  dither,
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
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

/** How steep the street is. */
const SLOPE = 0.15
const INK = hex('#1f2740')
const SHADE = hex('#4b4f86')
const STONE = hex('#f6ead8')
const STONE_DARK = hex('#c9b6b0')
const GLASS = hex('#3f6488')
const IRON = hex('#26314a')
const YELLOW = hex('#f7b92f')
const LEAF = ['#2f6b4c', '#4b9058', '#82b865'].map(hex)

interface House {
  width: number
  tall: number
  /** Color of the façade at a point measured from its corner. */
  tile: (x: number, y: number) => Color
  shutter: Color
  door: Color
}

const plaster = (main: string, worn: string) => {
  const [a, b] = [hex(main), hex(worn)]
  return (x: number, y: number) => (noise(x / 13, y / 11, 4) + dither(x, y) * 0.1 > 0.74 ? b : a)
}

const azulejo = (base: string, ink: string, accent: string) => {
  const colors: Record<string, Color> = { '.': hex(base), '#': hex(ink), o: hex(accent) }
  const rows = ['#..#..#.', '..###...', '.##o##..', '#.ooo.#.', '.##o##..', '..###...', '#..#..#.', '........']
  return (x: number, y: number) => colors[rows[y & 7]![x & 7]!]!
}

const diamonds = (a: string, b: string, joint: string) => {
  const [light, dark, grout] = [hex(a), hex(b), hex(joint)]
  return (x: number, y: number) => {
    const u = (x + y) % 12
    const v = (((x - y) % 12) + 12) % 12
    if (u === 0 || v === 0) return grout
    return u < 6 === v < 6 ? light : dark
  }
}

const HOUSES: readonly House[] = [
  { width: 58, tall: 112, tile: azulejo('#eef2f2', '#4f83c4', '#f2c25a'), shutter: hex('#2f6b5c'), door: hex('#b8483f') },
  { width: 50, tall: 128, tile: plaster('#f2a39a', '#dc8684'), shutter: hex('#f6ead8'), door: hex('#2f6b5c') },
  { width: 62, tall: 104, tile: diamonds('#a9d6bd', '#7cb99e', '#e9f5ea'), shutter: hex('#8a4a44'), door: hex('#3f6fa3') },
  { width: 54, tall: 122, tile: plaster('#fbd27a', '#eab65e'), shutter: hex('#3f6fa3'), door: hex('#6a4a5c') },
  { width: 60, tall: 110, tile: azulejo('#fdf3da', '#e0954a', '#3f7fb0'), shutter: hex('#2f6b5c'), door: hex('#3f6fa3') },
]

const POTS = ['#e5484d', '#f2789f', '#f6a13c'].map(hex)

const paintFlowers = (p: Pixels, x: number, y: number, width: number, seed: number) => {
  const rng = createRng(seed)
  for (let dx = 0; dx < width; dx += 6) {
    rect(p, x + dx, y - 3, 5, 3, hex('#c9684a'))
    for (let i = 0; i < 7; i++) rect(p, x + dx - 1 + rng() * 6, y - 8 + rng() * 5, 2, 2, LEAF[Math.floor(rng() * 3)]!)
    for (let i = 0; i < 4; i++) rect(p, x + dx - 1 + rng() * 6, y - 9 + rng() * 5, 2, 1, POTS[seed % 3]!)
  }
}

/** Middle of the balcony, and its floor. */
interface Balcony {
  x: number
  y: number
}

const paintRailing = (p: Pixels, { x, y }: Balcony) => {
  for (let dx = -10; dx <= 10; dx += 2) rect(p, x + dx, y - 8, 1, 8, IRON)
  rect(p, x - 10, y - 9, 21, 1, IRON)
}

const paintHouse = (p: Pixels, x: number, base: number, groundAt: (x: number) => number, house: House, seed: number): Balcony[] => {
  const { width, tall, tile, shutter, door } = house
  const rng = createRng(seed)
  const top = base - tall
  const spots: Balcony[] = []
  for (let dx = 0; dx < width; dx++) {
    const ground = groundAt(x + dx)
    for (let y = Math.max(0, top); y < ground; y++) {
      if (x + dx < 0 || x + dx >= p.w) continue
      const color = ground - y < 11 ? (ground - y === 10 ? STONE : mix(STONE_DARK, hex('#8f93a8'), 0.45)) : tile(dx, y - top)
      p.data[y * p.w + x + dx] = dx > width - 5 ? mix(color, SHADE, 0.28) : color
    }
  }
  for (let y = top; y < groundAt(x) - 6; y += 8) {
    rect(p, x, y, 3, 7, STONE)
    rect(p, x + 1, y + 4, 3, 3, STONE)
  }
  // Cornice and tiles
  rect(p, x - 2, top - 3, width + 4, 4, STONE)
  rect(p, x - 2, top + 1, width + 4, 1, STONE_DARK)
  poly(p, [[x - 2, top - 3], [x + 5, top - 13], [x + width - 5, top - 13], [x + width + 2, top - 3]], hex('#d9744f'))
  for (let dx = 1; dx < width; dx += 3) rect(p, x + dx, top - 11, 1, 8, hex('#b4553f'))
  rect(p, x + 5, top - 14, width - 10, 1, hex('#f0a070'))

  const columns = Math.floor((width - 8) / 22)
  const step = (width - 6) / columns
  for (let row = 0; row < 2; row++) {
    const y = top + 9 + row * 33
    for (let i = 0; i < columns; i++) {
      const wx = Math.round(x + 3 + step * (i + 0.5) - 5)
      rect(p, wx - 2, y - 2, 15, 24, STONE)
      rect(p, wx - 2, y + 21, 15, 1, STONE_DARK)
      rect(p, wx, y, 11, 21, GLASS)
      poly(p, [[wx, y + 9], [wx + 8, y], [wx + 11, y], [wx, y + 13]], hex('#7fa9c4'))
      rect(p, wx, y, 11, 2, mix(GLASS, INK, 0.5))
      rect(p, wx + 5, y, 1, 21, STONE)
      rect(p, wx, y + 7, 11, 1, STONE)
      if (rng() < 0.6) {
        for (const dx of [-7, 13]) {
          rect(p, wx + dx, y - 1, 5, 23, shutter)
          for (let k = 1; k < 22; k += 2) rect(p, wx + dx + 1, y + k, 3, 1, mix(shutter, INK, 0.28))
        }
      }
      // Wrought iron
      const spot = { x: wx + 5, y: y + 22 }
      rect(p, spot.x - 10, spot.y, 21, 2, STONE)
      rect(p, spot.x - 10, spot.y + 2, 21, 1, STONE_DARK)
      if (rng() < 0.5) paintFlowers(p, spot.x - 8, spot.y, 17, seed * 3 + i + row)
      paintRailing(p, spot)
      spots.push(spot)
    }
  }

  // Ground floor: a door, and a shop under its awning
  const dx = Math.round(x + width * 0.28)
  const foot = groundAt(dx)
  rect(p, dx - 8, foot - 30, 17, 30, STONE)
  ellipse(p, dx, foot - 30, 8, 4, STONE)
  rect(p, dx - 6, foot - 24, 13, 23, door)
  rect(p, dx, foot - 24, 1, 23, mix(door, INK, 0.45))
  for (const [ox, oy] of [[-4, -21], [3, -21], [-4, -11], [3, -11]] as const) rect(p, dx + ox, foot + oy, 3, 7, mix(door, INK, 0.25))
  ellipse(p, dx, foot - 28, 5, 3, GLASS)
  rect(p, dx + 2, foot - 13, 1, 2, YELLOW)
  rect(p, dx - 8, foot - 2, 17, 3, STONE_DARK)
  const sx = Math.round(x + width * 0.7)
  const sill = groundAt(sx)
  rect(p, sx - 11, sill - 31, 23, 21, STONE)
  rect(p, sx - 9, sill - 29, 19, 18, mix(GLASS, hex('#ffd99a'), 0.35))
  rect(p, sx, sill - 29, 1, 18, STONE)
  rect(p, sx - 9, sill - 16, 19, 1, STONE_DARK)
  for (let i = 0; i < 5; i++) ellipse(p, sx - 7 + i * 4, sill - 18, 1, 1, hex(i % 2 === 0 ? '#f0b050' : '#c9784a'))
  for (let i = 0; i < 27; i++) {
    const stripe = Math.floor(i / 4) % 2 === 0 ? mix(shutter, hex('#ffffff'), 0.12) : STONE
    rect(p, sx - 13 + i, sill - 35, 1, 7, stripe)
    rect(p, sx - 13 + i, sill - 28, 1, i % 4 === 0 || i % 4 === 3 ? 1 : 2, stripe)
  }
  return spots
}

/** Tram 28 on level ground; the street tilts it later. Its rails are at `y`. */
const paintTram = (out: Pixels, x: number, y: number, t: number) => {
  const cream = hex('#fbf1dc')
  const dark = hex('#c98a22')
  const rock = Math.sin(t * 2.1) > 0.7 ? 1 : 0
  // Truck
  rect(out, x - 30, y - 8, 61, 5, INK)
  for (const wx of [-19, 19]) {
    disc(out, x + wx, y - 4, 4, hex('#39415c'))
    disc(out, x + wx, y - 4, 2, hex('#8f9ab0'))
    const a = t * 3.2
    rect(out, x + wx + Math.cos(a) * 3, y - 4 + Math.sin(a) * 3, 1, 1, cream)
  }
  for (const side of [-1, 1]) line(out, x + side * 48, y - 7, x + side * 53, y - 3, 2, INK)
  const b = y - rock
  // Body: yellow below, cream around the windows
  poly(out, [[x - 53, b - 9], [x - 54, b - 25], [x - 51, b - 44], [x + 52, b - 44], [x + 55, b - 25], [x + 54, b - 9]], YELLOW)
  rect(out, x - 52, b - 12, 106, 4, dark)
  rect(out, x - 53, b - 25, 108, 1, cream)
  rect(out, x - 53, b - 23, 107, 1, hex('#ffe08a'))
  poly(out, [[x - 53, b - 26], [x - 51, b - 42], [x + 52, b - 42], [x + 54, b - 26]], cream)
  // Windows with everybody inside
  const people = [
    ['#3a2028', '#eeb48c', '#3f8f92'],
    ['#d9d4dc', '#e2a98c', '#8a5f9c'],
    null,
    ['#a5532f', '#f0c0a0', '#c9584c'],
    ['#1f1a24', '#9a5f45', '#e9c07a'],
    ['#5a3a30', '#d99a6e', '#3f6fa3'],
  ] as const
  people.forEach((who, i) => {
    const wx = x - 36 + i * 13
    rect(out, wx, b - 40, 11, 13, hex('#35506e'))
    rect(out, wx, b - 40, 11, 2, hex('#22344e'))
    if (who) {
      const [hair, skin, coat] = who.map(hex) as [Color, Color, Color]
      const nod = Math.sin(t * 0.9 + i * 2) > 0.6 ? 1 : 0
      rect(out, wx + 2, b - 30, 7, 3, coat)
      rect(out, wx + 3, b - 31, 5, 1, coat)
      rect(out, wx + 3, b - 36 + nod, 5, 5, skin)
      rect(out, wx + 2, b - 38 + nod, 6, 3, hair)
      rect(out, wx + 2, b - 36 + nod, 2, i === 3 ? 6 : 2, hair)
      rect(out, wx + 6, b - 35 + nod, 1, 1, INK)
      if (i === 0) rect(out, wx + 3, b - 36 + nod, 2, 3, hex('#f3e6cf'))
    }
    line(out, wx + 10, b - 38, wx + 8, b - 33, 1, hex('#5f86a6'))
    rect(out, wx, b - 28, 11, 1, hex('#d9c9b0'))
  })
  // A dog enjoys the wind
  const px = x - 36 + 2 * 13
  const ear = Math.sin(t * 5) > 0 ? 1 : 0
  rect(out, px + 2, b - 33, 7, 5, hex('#c98a55'))
  rect(out, px + 5, b - 37, 6, 6, hex('#c98a55'))
  rect(out, px + 10, b - 35, 5, 4, hex('#f3e3c8'))
  rect(out, px + 14, b - 35, 2, 2, INK)
  rect(out, px + 9, b - 36, 1, 2, INK)
  rect(out, px + 4 - ear, b - 37 + ear, 3, 5, hex('#6b3d30'))
  rect(out, px + 11, b - 31, 2, 2, hex('#f2789f'))
  // Platforms at both ends
  for (const [dx, width] of [[-50, 11], [43, 9]] as const) {
    rect(out, x + dx, b - 40, width, 13, hex('#35506e'))
    rect(out, x + dx, b - 40, width, 2, hex('#22344e'))
  }
  rect(out, x + 44, b - 35, 5, 5, hex('#d99a6e'))
  rect(out, x + 43, b - 38, 7, 3, hex('#27365c'))
  rect(out, x + 47, b - 36, 4, 1, hex('#27365c'))
  rect(out, x + 43, b - 30, 7, 3, hex('#27365c'))
  for (const dx of [-39, 42]) rect(out, x + dx, b - 42, 1, 33, dark)
  // Roof, number and lights
  poly(out, [[x - 54, b - 44], [x - 48, b - 49], [x + 49, b - 49], [x + 56, b - 44]], hex('#dfe4e6'))
  rect(out, x - 54, b - 45, 111, 1, hex('#a9b3bd'))
  rect(out, x - 30, b - 52, 62, 3, hex('#c3cbd2'))
  rect(out, x + 36, b - 55, 15, 9, INK)
  for (const [dx, rows] of [[38, ['###', '..#', '###', '#..', '###']], [43, ['###', '#.#', '###', '#.#', '###']]] as const) {
    rows.forEach((row, dy) => [...row].forEach((c, i) => c === '#' && rect(out, x + dx + i, b - 53 + dy, 1, 1, hex('#fff3cf'))))
  }
  disc(out, x + 53, b - 18, 3, hex('#fff6d8'))
  rect(out, x + 55, b - 19, 1, 3, hex('#ffffff'))
  rect(out, x - 54, b - 17, 2, 3, hex('#d8433a'))
  rect(out, x - 14, b - 20, 30, 6, cream)
  for (let i = 0; i < 7; i++) rect(out, x - 12 + i * 4, b - 18, i % 3 === 2 ? 1 : 3, 2, hex('#b8483f'))
}

/** Somebody climbing home with the shopping. `y` is the ground. */
const paintNeighbour = (out: Pixels, x: number, y: number, t: number) => {
  const step = Math.sin(t * 3)
  for (const [side, color] of [[-1, '#c98f78'], [1, '#e2a98c']] as const) {
    line(out, x, y - 10, x + step * 3 * side, y - 2, 2, hex(color))
    rect(out, x + step * 3 * side - 3, y - 2, 4, 2, hex('#6a3f4c'))
  }
  poly(out, [[x - 4, y - 8], [x - 4, y - 18], [x - 2, y - 21], [x + 3, y - 21], [x + 4, y - 17], [x + 5, y - 8]], hex('#3f8f92'))
  rect(out, x + 2, y - 20, 2, 12, hex('#2f6f78'))
  ellipse(out, x, y - 25, 3, 3, hex('#eebf9f'))
  ellipse(out, x + 1, y - 27, 3, 2, hex('#e6e0e6'))
  disc(out, x + 4, y - 27, 1, hex('#e6e0e6'))
  rect(out, x - 2, y - 25, 1, 1, INK)
  // Trolley with a loaf sticking out
  line(out, x + 3, y - 15, x + 11, y - 13, 1, hex('#2f6f78'))
  line(out, x + 12, y - 13, x + 15, y - 18, 2, hex('#e0a860'))
  rect(out, x + 9, y - 13, 7, 11, hex('#c9584c'))
  rect(out, x + 9, y - 8, 7, 2, STONE)
  rect(out, x + 11, y - 2, 3, 3, INK)
}

/** A neighbour waters the geraniums, and stops to look at the street. */
const paintGardener = (out: Pixels, spot: Balcony, t: number) => {
  const x = spot.x - 3
  const y = spot.y
  const pour = clamp(Math.sin(t * 0.45) * 3 + 1)
  const skin = hex('#d99a6e')
  const dress = hex('#e8a93a')
  for (const dx of [-2, 1]) {
    rect(out, x + dx, y - 6, 2, 5, skin)
    rect(out, x + dx, y - 1, 3, 1, hex('#c23b45'))
  }
  poly(out, [[x - 4, y - 5], [x - 3, y - 15], [x - 2, y - 17], [x + 3, y - 17], [x + 3, y - 14], [x + 5, y - 5]], dress)
  for (const [dx, dy] of [[-2, 14], [1, 12], [-3, 9], [2, 8], [0, 15]] as const) rect(out, x + dx, y - dy, 1, 1, hex('#fff3df'))
  rect(out, x, y - 18, 2, 2, mix(skin, INK, 0.2))
  ellipse(out, x + 1, y - 21, 3, 3, skin)
  rect(out, x - 2, y - 25, 6, 3, hex('#3a2434'))
  rect(out, x - 3, y - 24, 2, 5, hex('#3a2434'))
  disc(out, x - 3, y - 25, 1, hex('#3a2434'))
  rect(out, x + 3, y - 21, 1, 1, INK)
  rect(out, x + 2, y - 19, 2, 1, hex('#b84f4a'))
  // Watering can
  const cy = y - 13 - Math.round(pour * 2)
  line(out, x + 1, y - 15, x + 5, cy + 1, 2, skin)
  rect(out, x + 5, cy, 5, 4, hex('#3f8f92'))
  rect(out, x + 5, cy - 2, 4, 1, hex('#2f6f78'))
  line(out, x + 10, cy + 2, x + 12, cy + Math.round(pour * 2), 1, hex('#3f8f92'))
  if (pour > 0.7) for (let i = 0; i < 4; i++) rect(out, x + 13 + (i > 1 ? 1 : 0), cy + 2 + ((i * 2 + Math.floor(t * 9)) % 7), 1, 1, hex('#d6f0fb'))
  paintRailing(out, spot)
}

const CLOTHES = ['#ffffff', '#f2a39a', '#7fb4dc', '#fbe08a', '#e5605a', '#ffffff', '#9fd0b4'].map(hex)

export const createLisbon: SceneFactory = (w, h) => {
  const cx = Math.round(w / 2)
  const level = Math.round(h * (h > w ? 0.77 : 0.7))
  const groundAt = (x: number) => Math.round(level + (x - cx) * SLOPE)
  const edge = cx + Math.round(Math.min(74, w * 0.17))
  const river = Math.round(Math.min(h * 0.47, level - 52))

  const sky = createPixels(w, h)
  gradient(sky, 0, river, ['#3f95d6', '#72bbe6', '#a9dcee', '#e2f3ea', '#fff0cf'], 18)
  const clouds = createClouds(w, Math.round(river * 0.7), 52, 0.38, (_, density) => (density > 0.07 ? hex('#ffffff') : hex('#dcf0f6')))

  // ── River, bridge and roofs at the end of the street ──
  const view = createPixels(w, h)
  for (let x = 0; x < w; x++) {
    const top = river - 7 - Math.round(noise(x / 40, 0, 7) * 10)
    for (let y = top; y < river; y++) rect(view, x, y, 1, 1, mix(hex('#8fb3c0'), hex('#b9d6d2'), (y - top) / 14))
  }
  const waters = ['#6fc0da', '#4fa6cf', '#3b8cc0', '#3b8cc0'].map(hex)
  for (let y = river; y < h; y++) for (let x = 0; x < w; x++) view.data[y * w + x] = waters[clamp(Math.floor((y - river) / 12 + dither(x, y)), 0, 3)]!
  const red = hex('#d9574a')
  const towers = [edge + 34, edge + 108]
  const roadway = river - 11
  rect(view, edge - 10, roadway, w, 2, red)
  for (let x = edge - 10; x < w; x += 5) rect(view, x, roadway + 2, 3, 1, mix(red, INK, 0.3))
  for (const tower of towers) {
    for (const dx of [-3, 2]) rect(view, tower + dx, river - 44, 2, 46, red)
    for (const dy of [44, 33, 22]) rect(view, tower - 3, river - dy, 7, 2, red)
  }
  for (let x = edge - 10; x < w; x++) {
    const span = towers[1]! - towers[0]!
    const local = ((((x - towers[0]!) % span) + span) % span) / span
    const sag = Math.round(roadway - 2 - 31 * (2 * local - 1) ** 2)
    rect(view, x, sag, 1, 1, red)
    if (x % 5 === 0) rect(view, x, sag, 1, roadway - sag, mix(red, hex('#bfe0e6'), 0.5))
  }
  // Roofs step down to the water
  const rng = createRng(21)
  for (let row = 0; row < 7; row++) {
    const base = river + 30 + row * 13
    for (let x = edge - 12 + (row % 2) * 9; x < w + 10; ) {
      const bw = 15 + Math.floor(rng() * 13)
      const y = base + Math.round((x - edge) * 0.06 + rng() * 5)
      const wall = hex(['#fbf0dc', '#f6c9b0', '#fbdf9f', '#dfeaea', '#f2b2a4'][Math.floor(rng() * 5)]!)
      rect(view, x, y, bw, h - y, wall)
      rect(view, x + bw - 3, y, 3, h - y, mix(wall, SHADE, 0.28))
      poly(view, [[x - 1, y + 1], [x + 3, y - 6], [x + bw - 3, y - 6], [x + bw + 1, y + 1]], hex(rng() < 0.5 ? '#d9744f' : '#c9623f'))
      for (let i = 2; i < bw - 1; i += 3) rect(view, x + i, y - 4, 1, 5, hex('#a84f3a'))
      for (let i = 4; i < bw - 5; i += 7) {
        rect(view, x + i, y + 4, 3, 5, GLASS)
        rect(view, x + i, y + 4, 1, 5, hex('#8ab2c8'))
      }
      x += bw + 1
    }
  }
  const cypress = edge + 62
  for (const [dx, tall] of [[0, 32], [8, 24]] as const) ellipse(view, cypress + dx, river + 44 - tall / 2, 3, tall / 2, LEAF[0]!)

  // ── The street ──
  const street = createPixels(w, h)
  const spots: Balcony[] = []
  for (let x = edge, i = 0; x > -6; i++) {
    const house = HOUSES[i % HOUSES.length]!
    x -= house.width
    spots.push(...paintHouse(street, x, groundAt(x + house.width / 2), groundAt, house, 31 + i * 7))
  }
  if (w > 470) {
    for (let x = cx + 212, i = 3; x < w + 6; i++) {
      const house = HOUSES[i % HOUSES.length]!
      paintHouse(street, x, groundAt(x + house.width / 2), groundAt, house, 90 + i * 7)
      x += house.width
    }
  }
  const stones = ['#c3b9bb', '#aba3ae', '#9791a3', '#857f97'].map(hex)
  for (let x = 0; x < w; x++) {
    const top = groundAt(x)
    for (let y = Math.max(0, top); y < h; y++) {
      const d = y - top
      const k = (y - top) / (h - level)
      let color: Color
      if (d < 7) color = d === 0 ? hex('#fff7e6') : d === 6 ? STONE_DARK : (x + d * 3) % 7 === 0 ? hex('#e2d4c6') : hex('#f3e6d2')
      else if (d < 50) {
        // Cobbles and two shiny rails
        const course = Math.floor((d - 7) / 3)
        const joint = (d - 7) % 3 === 2 || (x + (course % 2) * 3) % 6 === 0
        color = joint ? hex('#7b758d') : stones[Math.floor(noise(Math.floor((x + (course % 2) * 3) / 6) * 1.7, course * 1.3, 15) * 3.99)]!
        if (d === 20 || d === 31) color = hex('#eef3f6')
        if (d === 21 || d === 32) color = hex('#565069')
      } else if (d < 53) color = d === 50 ? hex('#fff3df') : STONE_DARK
      else {
        // Calçada: waves of black and white stone
        const wave = (((d + Math.sin(x / 13) * 5) % 18) + 18) % 18
        color = wave < 7 ? hex('#625e7c') : (x + d * 2) % 5 === 0 ? hex('#d3c8c4') : hex('#eee2d2')
      }
      // The houses behind us cast their shadow on the near side
      const roofline = 38 + (Math.floor((x + 20) / 46) % 3) * 6 + Math.round(noise(Math.floor(x / 23), 2, 9) * 4)
      if (d > roofline) color = mix(color, SHADE, 0.5)
      rect(street, x, y, 1, 1, mix(color, hex('#272a55'), Math.floor(clamp(k * 0.95 - 0.35) * 8 + dither(x, y)) / 12))
    }
  }

  // Bougainvillea hangs from somebody's terrace
  const flowers = createPixels(w, h)
  const blooms = ['#8f2f6f', '#c93f8a', '#ec6aa6', '#ffa6cb'].map(hex)
  const reach = Math.round(clamp(w * 0.22, 54, 100))
  for (const pass of [0, 1, 2, 3]) {
    const spread = createRng(77)
    for (let i = 0; i < 54; i++) {
      const along = spread() ** 1.3
      const x = w - along * reach
      const y = spread() * (34 * (1 - along) ** 0.7 + 8) + (spread() < 0.2 ? 9 : 0) - 4
      const r = 6.4 - pass * 1.6
      if (pass === 0 && i % 3 === 0) ellipse(flowers, x + 2, y + 4, 5, 4, LEAF[i % 2]!)
      else ellipse(flowers, x - pass * 0.9, y - pass * 1.1, r, r * 0.72, blooms[pass]!)
    }
  }

  const balconies = spots.filter((spot) => spot.x > 16 && spot.x < edge - 8).sort((a, b) => b.x - a.x)
  const gardener = balconies.find((spot) => spot.y > h * 0.24) ?? balconies[0]!
  paintFlowers(street, gardener.x + 5, gardener.y, 6, 6)
  // Ropes go from balcony to balcony
  const ropes = balconies.flatMap((from, i) => {
    const to = balconies.find((spot) => spot.x < from.x - 22 && spot.x > from.x - 74 && Math.abs(spot.y - from.y) < 22)
    return to && i % 2 === 1 ? [{ from, to }] : []
  }).filter(({ from, to }, i, all) => all.findIndex((rope) => rope.to === to) === i && from.y > 24 && to !== gardener && from !== gardener).slice(0, 4)

  const wireAt = (x: number) => groundAt(x) - 50
  const sprite = createPixels(128, 66)

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, Math.round(river * 0.12), t * 1.2)
      if (weather > 0) for (let i = 0; i < river * w; i++) out.data[i] = mix(out.data[i]!, hex('#8fa0b8'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.26, hex('#ffffff'), river)
      for (let i = 0; i < 5; i++) {
        const gx = ((t * 7 + i * 41 + w * 0.5) % (w + 60)) - 30
        const gy = river * 0.34 + i * 7 + Math.sin(t * 0.8 + i * 2) * 4
        const flap = Math.sin(t * 3.4 + i * 1.7) > 0 ? 1 : 0
        rect(out, gx - 4, gy - flap, 3, 1, hex('#ffffff'))
        rect(out, gx - 1, gy, 2, 1, hex('#dfe9f0'))
        rect(out, gx + 1, gy - flap, 3, 1, hex('#ffffff'))
      }
      overlay(out, view)
      for (let y = river + 2; y < river + 28; y += 2) {
        for (let x = edge; x < w; x++) if (noise(x / 9 + t * 0.15, y * 0.8, 33) > 0.74 && waters.includes(out.data[y * w + x]!)) tint(out, x, y, hex('#f4fdff'), 0.6)
      }
      // A ferry crosses, slowly
      const ferry = Math.round(edge - 20 + ((t * 2.2 + 46) % (w - edge + 50)))
      rect(out, ferry - 9, river + 5, 19, 3, hex('#f2f2ee'))
      rect(out, ferry - 8, river + 8, 17, 1, hex('#e07a3c'))
      rect(out, ferry - 6, river + 1, 11, 4, hex('#f7b92f'))
      rect(out, ferry + 1, river - 2, 2, 3, INK)
      overlay(out, street)

      ropes.forEach(({ from, to }, r) => {
        const length = from.x - to.x
        for (let k = 0; k <= length; k++) {
          const y = to.y - 6 + ((from.y - to.y) * k) / length + Math.sin((k / length) * Math.PI) * 2
          rect(out, to.x + k, y, 1, 1, hex('#f2f2ee'))
          const n = Math.floor((k - 5) / 9)
          const at = (k - 5) % 9
          if (k < 5 || k > length - 6 || at > 6) continue
          // Every piece swings on its own
          const wind = Math.sin(t * 1.5 + n * 1.3 + r) * 1.3
          const color = CLOTHES[(n * 3 + r) % CLOTHES.length]!
          const kind = (n + r) % 3
          const long = kind === 0 ? 9 : kind === 1 ? 12 : 7
          for (let d = 1; d < long; d++) {
            if (kind === 0 && d > 3 && (at === 0 || at === 6)) continue
            if (kind === 1 && d > 5 && at === 3) continue
            if (kind === 2 && at > 4) continue
            rect(out, to.x + k + Math.round((wind * d) / long), y + d, 1, 1, at > 4 ? mix(color, SHADE, 0.2) : color)
          }
        }
      })
      paintGardener(out, gardener, t)

      const walk = w + 40 - ((t * 3 + w * 0.42) % (w + 80))
      paintNeighbour(out, Math.round(walk), groundAt(walk) + 5, t)

      // Overhead wire and the tram, tilted column by column
      for (let x = 0; x < w; x++) tint(out, x, wireAt(x), INK, 0.7)
      const tram = Math.round(((t * 11 + w * 0.42 + 24) % (w + 160)) - 80)
      for (let dx = -52; dx <= 54; dx++) for (let d = 23; d < 30; d++) if (Math.abs(dx) < 52 - Math.abs(d - 26) * 2) tint(out, tram + dx + 4, groundAt(tram + dx) + d, hex('#2b2b58'), 0.45)
      sprite.data.fill(0)
      paintTram(sprite, 64, 63, t)
      for (let sx = 0; sx < sprite.w; sx++) {
        const x = tram - 64 + sx
        if (x < 0 || x >= w) continue
        const top = groundAt(x) + 25 - 63
        for (let sy = 0; sy < sprite.h; sy++) {
          const color = sprite.data[sy * sprite.w + sx]!
          const y = top + sy
          if (color !== 0 && y >= 0 && y < h) out.data[y * w + x] = color
        }
      }
      line(out, tram - 4, groundAt(tram - 4) + 25 - 52, tram - 26, wireAt(tram - 26), 1, INK)
      overlay(out, flowers)
      // Petals let go
      for (let i = 0; i < 7; i++) {
        const age = (t * 0.05 + i * 0.31) % 1
        tint(out, w - 14 - ((i * 23) % reach) - age * 40 + Math.sin(age * 20 + i) * 4, 20 + age * h * 0.7, blooms[2]!, 0.9 * (1 - age ** 4))
      }
      paintRain(out, t, weather, hex('#eef4ff'))
    },
  }
}
