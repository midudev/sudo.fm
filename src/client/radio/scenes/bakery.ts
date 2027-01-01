/** Panadería: the first loaves come out while the street is still blue. */
import {
  bakeGlow,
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
  overlay,
  paintFlash,
  paintRain,
  rect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintShadow, paintSide, type Figure } from './figures.ts'
import { paintBust, type Person } from './people.ts'
import { FIRELIGHT, fireLevel, paintFire, paintSparks, paintSteam, skyline } from './props.ts'
import { paintBricks, paintTiles } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#21141c')
const WOOD = hex('#8a5638')
const WOOD_LIGHT = hex('#c98a54')
const WOOD_DARK = hex('#4f2f2a')
const LINEN = hex('#f3e9d8')
const LINEN_SHADE = hex('#cdb7a4')
const CRUST = hex('#c9803f')
const CRUST_LIGHT = hex('#eeb467')
const CRUST_DARK = hex('#8a4c2a')
const DOUGH = hex('#f1dcb8')
const LAMP = hex('#ffd591')
const HOLLOW = hex('#3a1a1c')

const BAKER: Figure = {
  skin: hex('#e2a07a'),
  hair: hex('#4a2a26'),
  top: LINEN,
  trousers: hex('#4a5878'),
  shoes: hex('#3a2a30'),
  style: 'beard',
}
const KNEADER: Person = { skin: hex('#a86a4c'), hair: hex('#2b1a20'), top: hex('#7fa39a'), style: 'bun' }

const roundLoaf = (p: Pixels, x: number, y: number, half: number) => {
  ellipse(p, x, y - half * 0.6, half, half * 0.62, CRUST)
  ellipse(p, x - 1, y - half * 0.8, half * 0.7, half * 0.36, CRUST_LIGHT)
  rect(p, x - half + 1, y, half * 2 - 1, 1, CRUST_DARK)
  for (const dx of [-half * 0.4, 0, half * 0.4]) line(p, x + dx - 1, y - half * 0.5, x + dx + 1, y - half * 1.05, 1, DOUGH)
}

const baguette = (p: Pixels, x0: number, y0: number, x1: number, y1: number) => {
  line(p, x0, y0, x1, y1, 4, CRUST)
  line(p, x0, y0 - 1, x1, y1 - 1, 1, CRUST_LIGHT)
  for (let k = 0.2; k < 0.95; k += 0.2) {
    const x = x0 + (x1 - x0) * k
    const y = y0 + (y1 - y0) * k
    line(p, x - 1, y + 1, x + 1, y - 1, 1, DOUGH)
  }
}

const croissant = (p: Pixels, x: number, y: number) => {
  ellipse(p, x, y - 2, 5, 2, CRUST)
  rect(p, x - 5, y - 1, 3, 2, CRUST_DARK)
  rect(p, x + 3, y - 1, 3, 2, CRUST_DARK)
  rect(p, x - 2, y - 4, 1, 3, CRUST_LIGHT)
  rect(p, x + 1, y - 4, 1, 3, CRUST_LIGHT)
}

/** A floppy baker's hat. `y` is where it meets the forehead. */
const paintHat = (out: Pixels, x: number, y: number) => {
  for (const [dx, dy, r] of [[-5, -7, 4], [5, -7, 4], [0, -9, 5]] as const) disc(out, x + dx, y + dy, r, LINEN)
  rect(out, x - 6, y - 6, 13, 6, LINEN)
  rect(out, x - 6, y - 2, 13, 2, LINEN_SHADE)
  line(out, x - 2, y - 11, x - 2, y - 5, 1, LINEN_SHADE)
  line(out, x + 3, y - 10, x + 3, y - 5, 1, LINEN_SHADE)
}

export const createBakery: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w / 2)
  const spread = clamp((w - 234) / 190)
  const rng = createRng(31)

  // ── The street, an hour before the sun ──
  const table = floor - 16
  const win = { x: cx + 18 + Math.round(spread * 10), w: 72 + Math.round(spread * 8), y: Math.round(Math.max(22, floor - 122 - Math.max(0, h - 300) * 0.25)), bottom: table - 24 }
  const street = createPixels(w, h)
  gradient(street, win.y, win.bottom, ['#16245c', '#26448a', '#4a78b4', '#8fb4cc'], 14)
  skyline(street, { seed: 52, base: win.bottom, min: 30, max: 62, color: hex('#1c2c62'), light: hex('#ffcf87'), lit: 0.06, darkBelow: win.bottom - 16 })
  rect(street, 0, win.bottom - 7, w, 7, hex('#2b3f74'))
  rect(street, 0, win.bottom - 7, w, 1, hex('#6f92bc'))
  const lampX = win.x + Math.round(win.w * 0.72)
  glow(street, lampX, win.bottom - 46, 32, 34, hex('#ffd591'), 0.6)
  rect(street, lampX, win.bottom - 42, 2, 38, INK)
  rect(street, lampX - 1, win.bottom - 6, 4, 3, INK)
  rect(street, lampX - 2, win.bottom - 49, 6, 6, hex('#fff0c4'))
  rect(street, lampX - 3, win.bottom - 51, 8, 2, INK)

  // ── The bakehouse ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#2c1c26', '#4c3034', '#70483f', '#855a49'], 12)
  // Tiled up to the waist
  const tiles = floor - 52
  for (let y = tiles; y < floor; y++) {
    for (let x = 0; x < w; x++) {
      const joint = (y - tiles) % 9 === 0 || (x + (Math.floor((y - tiles) / 9) % 2) * 7) % 14 === 0
      const k = clamp((y - tiles) / 70) * 6
      room.data[y * w + x] = mix(joint ? hex('#9c8274') : hex('#d3bfa6'), hex('#6e4640'), Math.floor(k + dither(x, y)) / 8 + 0.14)
    }
  }
  rect(room, 0, tiles - 3, w, 3, hex('#5f8f86'))
  rect(room, 0, tiles - 3, w, 1, hex('#8fbdb0'))
  // Ceiling beams
  rect(room, 0, 0, w, 9, WOOD_DARK)
  rect(room, 0, 8, w, 1, WOOD)
  for (let x = (cx % 52) - 52; x < w; x += 52) {
    rect(room, x, 9, 9, 7, WOOD_DARK)
    rect(room, x, 15, 9, 1, WOOD)
    rect(room, x, 9, 1, 7, WOOD)
  }
  // Window
  rect(room, win.x - 4, win.y - 4, win.w + 8, win.bottom - win.y + 8, WOOD)
  rect(room, win.x - 4, win.y - 4, win.w + 8, 1, WOOD_LIGHT)
  rect(room, win.x, win.y, win.w, win.bottom - win.y, 0)
  rect(room, win.x + win.w / 2 - 1, win.y, 2, win.bottom - win.y, WOOD)
  rect(room, win.x, win.y + 24, win.w, 2, WOOD)
  rect(room, win.x - 7, win.bottom + 3, win.w + 14, 3, WOOD_LIGHT)
  rect(room, win.x - 7, win.bottom + 6, win.w + 14, 1, WOOD_DARK)

  // ── Brick oven ──
  const oven = cx - Math.round(64 + spread * 50)
  const sill = floor - 40
  const brick = ['#9a4f3c', '#b5644a', '#87432f', '#a85a44'].map(hex)
  const joint = hex('#4a2626')
  paintBricks(room, oven - 17, 0, 36, floor - 112, brick.map((c) => mix(c, INK, 0.34)), mix(joint, INK, 0.34))
  const body = createPixels(w, h)
  paintBricks(body, oven - 58, floor - 116, 117, 116, brick, joint)
  // Round shoulders
  for (let y = floor - 116; y < floor - 62; y++) {
    const half = 58 * Math.sqrt(Math.max(0, 1 - ((floor - 62 - y) / 56) ** 2))
    rect(body, oven - 60, y, 60 - half, 1, 0)
    rect(body, oven + half, y, 62 - half, 1, 0)
    if (half > 2) {
      rect(body, oven - half, y, 2, 1, hex('#cf8260'))
      rect(body, oven + half - 3, y, 3, 1, hex('#6b3229'))
    }
  }
  overlay(room, body)
  // Mouth, with an arch of standing bricks
  const mouth = 23
  for (let a = 0; a <= 12; a++) {
    const r = Math.PI + (a / 12) * Math.PI
    const c = Math.cos(r)
    const s = Math.sin(r)
    line(room, oven + c * (mouth + 2), sill - 12 + s * (mouth - 2), oven + c * (mouth + 9), sill - 12 + s * (mouth + 5), 4, a % 2 === 0 ? hex('#d08a62') : hex('#b06a4c'))
  }
  const hollow = (half: number, color: Color) => {
    for (let y = -half; y <= 12; y++) {
      const reach = y < 0 ? half * Math.sqrt(1 - (y / half) ** 2) : half
      rect(room, oven - reach, sill - 12 + y, reach * 2 + 1, 1, color)
    }
  }
  hollow(mouth, INK)
  hollow(mouth - 3, HOLLOW)
  rect(room, oven - 34, sill, 69, 5, hex('#b9a08c'))
  rect(room, oven - 34, sill, 69, 1, hex('#e6d2ba'))
  rect(room, oven - 34, sill + 5, 69, 1, INK)
  // Where the wood is kept
  rect(room, oven - 22, sill + 13, 45, 27, INK)
  rect(room, oven - 20, sill + 15, 41, 25, hex('#2e191c'))
  for (const [dx, dy] of [[-14, 0], [-6, 0], [2, 0], [10, 0], [17, 0], [-10, -7], [-2, -7], [6, -7], [14, -7], [-6, -14], [2, -14]] as const) {
    disc(room, oven + dx, floor - 4 + dy, 3, WOOD_DARK)
    disc(room, oven + dx, floor - 4 + dy, 2, hex('#a8693f'))
    rect(room, oven + dx, floor - 4 + dy, 1, 1, WOOD_LIGHT)
  }

  // ── Shelves, already half full ──
  const shelf = win.x + win.w + 16
  const upright = Math.max(40, table - 98)
  rect(room, shelf - 3, upright, 3, floor - upright, WOOD)
  rect(room, shelf - 3, upright, 1, floor - upright, WOOD_LIGHT)
  /** Fills a shelf: loaves, baskets of baguettes, croissants or jars. */
  const stock = (kind: number, from: number, to: number, y: number) => {
    rect(room, from, y, to - from, 3, WOOD_LIGHT)
    rect(room, from, y + 2, to - from, 2, WOOD_DARK)
    for (let x = from + 10; x < to - 8; ) {
      if (kind === 0) {
        roundLoaf(room, x, y - 1, 8)
        x += 19
      } else if (kind === 1) {
        for (let k = 0; k < 5; k++) baguette(room, x - 5 + k * 4.5, y - 8, x - 8 + k * 6, y - 23 - (k % 2) * 2)
        rect(room, x - 8, y - 9, 24, 9, hex('#a5734a'))
        for (let k = 0; k < 24; k += 3) rect(room, x - 8 + k, y - 8 + (k % 2) * 2, 2, 6, hex('#c9955f'))
        rect(room, x - 9, y - 10, 26, 2, hex('#dcae74'))
        x += 34
      } else if (kind === 2) {
        croissant(room, x, y - 1)
        if (rng() < 0.7) croissant(room, x + 5, y - 5)
        x += 14
      } else {
        const color = [hex('#d9c7a8'), hex('#8fb0a4'), hex('#c9705a')][Math.floor(rng() * 3)]!
        rect(room, x - 5, y - 13, 11, 13, color)
        rect(room, x - 5, y - 13, 2, 13, mix(color, LINEN, 0.5))
        rect(room, x - 6, y - 15, 13, 3, WOOD)
        rect(room, x - 2, y - 8, 6, 4, LINEN)
        x += 17
      }
    }
  }
  for (let row = 0; row < 4; row++) {
    const y = table - 2 - row * 29
    if (y >= 44) stock(row, shelf, w + 16, y)
  }
  // Tall screens have room for more over the window
  for (let y = win.y - 24, i = 0; y > 62; y -= 40, i++) {
    stock([3, 0, 1, 2][i % 4]!, oven + 30, w + 16, y)
    for (let x = oven + 40; x < w; x += 44) {
      rect(room, x, y + 4, 2, 6, WOOD_DARK)
      rect(room, x, y + 4, 5, 2, WOOD_DARK)
    }
  }
  // Sacks on the floor under the shelves
  for (let x = shelf + 15, i = 0; x < w + 12; x += 25, i++) {
    const tall = 29 - (i % 2) * 5
    const color = i % 2 === 0 ? hex('#c9ae90') : hex('#b5967a')
    poly(room, [[x - 10, floor + 4], [x - 12, floor - tall + 11], [x - 6, floor - tall + 4], [x + 7, floor - tall + 4], [x + 13, floor - tall + 11], [x + 11, floor + 4]], color)
    line(room, x - 11, floor + 2, x - 11, floor - tall + 12, 1, LINEN)
    rect(room, x - 5, floor - tall + 1, 11, 4, mix(color, LINEN, 0.5))
    ellipse(room, x + 1, floor - 9, 4, 4, mix(color, WOOD_DARK, 0.4))
  }

  // Copper pans and a bunch of wheat on a rail
  const rail = Math.max(26, win.y - 8)
  const railX = oven + 52
  const railEnd = win.x - 12
  if (railEnd - railX > 26) {
    rect(room, railX, rail, railEnd - railX, 2, INK)
    for (let x = railX + 9, i = 0; x < railEnd - 4; x += 17, i++) {
      rect(room, x, rail + 2, 1, 9, INK)
      if (i % 3 === 1) {
        for (let k = -3; k <= 3; k++) {
          line(room, x, rail + 9, x + k * 1.8, rail + 27, 1, hex('#d9a658'))
          ellipse(room, x + k * 1.9, rail + 29 - Math.abs(k), 1, 3, hex('#f0cc7c'))
        }
        rect(room, x - 2, rail + 12, 5, 2, hex('#c9584c'))
      } else {
        disc(room, x, rail + 16, 6 - (i % 2), hex('#b5613c'))
        disc(room, x - 1, rail + 15, 3, hex('#e59a62'))
      }
    }
  }

  // Floor
  paintTiles(room, floor, hex('#a8755a'), hex('#7d5046'), hex('#1c1119'), 22, cx)
  for (let y = floor; y < floor + 3; y++) for (let x = 0; x < w; x++) tint(room, x, y, INK, 0.36 - (y - floor) * 0.1)

  // ── Table ──
  const tableX = cx + 12 + Math.round(spread * 8)
  const tableW = win.x + win.w - tableX + 12
  const counter = createPixels(w, h)
  for (const dx of [5, tableW - 10]) {
    rect(counter, tableX + dx, table + 6, 5, floor + 16 - table - 6, WOOD)
    rect(counter, tableX + dx, table + 6, 1, floor + 16 - table - 6, WOOD_LIGHT)
  }
  rect(counter, tableX, table, tableW, 5, WOOD_LIGHT)
  rect(counter, tableX, table, tableW, 1, hex('#efc08a'))
  rect(counter, tableX, table + 5, tableW, 4, WOOD)
  // Flour and the next loaves
  for (let i = 0; i < 46; i++) rect(counter, tableX + 4 + rng() * (tableW - 10), table - (rng() < 0.3 ? 1 : 0), 2, 1, LINEN)
  const rest = tableX + tableW - 11
  for (const [dx, dy] of [[0, 0], [-13, 0], [-6, -5]] as const) {
    ellipse(counter, rest + dx, table - 3 + dy, 6, 3, DOUGH)
    ellipse(counter, rest + dx - 1, table - 4 + dy, 3, 1, hex('#fff4dc'))
  }

  // Lamp over the table
  const kneader = tableX + Math.round(tableW * 0.42)
  const hang = { x: kneader + 2, y: Math.max(26, table - 96) }
  rect(counter, hang.x, 0, 1, hang.y - 6, INK)
  poly(counter, [[hang.x - 3, hang.y - 7], [hang.x + 4, hang.y - 7], [hang.x + 11, hang.y], [hang.x - 10, hang.y]], hex('#3f6a66'))
  line(counter, hang.x - 3, hang.y - 7, hang.x - 9, hang.y - 1, 1, hex('#8fbdb0'))
  rect(counter, hang.x - 9, hang.y, 19, 1, LAMP)
  rect(counter, hang.x - 3, hang.y + 1, 7, 2, hex('#fff3cf'))

  const light = bakeGlow(w, h, hang.x, hang.y + 40, 74, 66, hang.y)
  const heat = bakeGlow(w, h, oven, sill - 8, 120, 84)
  const spill = bakeGlow(w, h, oven + 6, floor + 6, 110, 34, floor)
  const ground = floor + 9
  const baker = oven + 66 + Math.round(spread * 14)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(street.data)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#dfe8ff'), win.bottom)
      paintRain(out, t, Math.max(rain, storm), hex('#c4dcf2'), win.bottom)
      overlay(out, room)

      // Inside the oven: embers at the back and the fire on one side
      const level = fireLevel(t)
      for (let y = sill - 32; y < sill; y++) {
        for (let x = Math.max(0, oven - 20); x <= oven + 20; x++) {
          if (out.data[y * w + x] === HOLLOW) tint(out, x, y, hex('#ff7a3a'), clamp(0.75 - Math.hypot((x - oven + 9) / 30, (y - sill + 6) / 24)) * level)
        }
      }
      paintFire(out, oven - 10, sill - 1, 15, 21, t)
      for (const dx of [5, 15]) {
        ellipse(out, oven + dx, sill - 3, 4, 2, CRUST_DARK)
        rect(out, oven + dx - 3, sill - 5, 5, 1, CRUST_LIGHT)
      }
      heat(out, FIRELIGHT, 0.3 * level)
      spill(out, FIRELIGHT, 0.3 * level)
      paintSparks(out, oven - 9, sill - 14, 18, t, 5)

      // In with the dough, out with the bread
      const turn = (t / 15) % 2
      const k = turn % 1
      const inside = (1 - Math.cos(k * Math.PI * 2)) / 2
      const going = k < 0.5
      const second = turn >= 1
      const hx = -15 - inside * 6
      const blade = oven + 26 - inside * 18
      const peelY = sill - 2
      const handY = peelY - ground + 62
      const pole = mix(WOOD_LIGHT, FIRELIGHT, 0.2)
      if (second !== going) {
        ellipse(out, blade - 2, peelY - 4, 7, 4, second ? CRUST : DOUGH)
        ellipse(out, blade - 3, peelY - 6, 4, 1, second ? CRUST_LIGHT : hex('#fff4dc'))
        if (second) for (const dx of [-4, 0, 4]) line(out, blade - 3 + dx, peelY - 3, blade - 1 + dx, peelY - 7, 1, DOUGH)
      }
      rect(out, blade - 11, peelY - 1, 19, 2, pole)
      line(out, blade + 8, peelY, baker + hx + 42, peelY + 1, 2, pole)
      if (second && !going && inside < 0.6) paintSteam(out, blade - 4, peelY - 9, t, LINEN, 12)

      paintShadow(out, baker, ground, 14)
      paintSide(out, baker, ground, BAKER, { facing: -1, hand: [Math.round(-hx), handY], farHand: [Math.round(-hx) + 8, handY - 1], nod: 1 })
      // Apron over the shirt, then the near arm again
      poly(out, [[baker - 9, ground - 54], [baker + 2, ground - 54], [baker + 3, ground - 22], [baker - 10, ground - 22]], hex('#7f5a4c'))
      rect(out, baker - 8, ground - 38, 11, 1, hex('#5f3f38'))
      const shoulder = ground - 62
      const sleeve = hex('#fbf3e4')
      line(out, baker, shoulder, baker - 6, shoulder + 13, 6, sleeve)
      line(out, baker - 6, shoulder + 13, baker + hx + 2, peelY, 5, sleeve)
      ellipse(out, baker + hx, peelY, 2, 2, BAKER.skin)
      paintHat(out, baker - 1, ground - 80)

      // Kneading: push, fold, push
      const push = Math.sin(t * 1.9)
      const nod = push > 0.3 ? 1 : 0
      paintShadow(out, tableX + tableW / 2, floor + 16, Math.round(tableW / 2), 0.35)
      paintShadow(out, kneader, floor + 12, 13, 0.3)
      for (const side of [-1, 1]) {
        const x = kneader + side * 5
        rect(out, x - 4, table, 9, floor + 8 - table, side === -1 ? hex('#39304a') : hex('#4a3f5f'))
        rect(out, x - 4 + side, floor + 8, 9, 3, LINEN_SHADE)
        rect(out, x - 4 + side, floor + 11, 9, 1, INK)
      }
      paintBust(out, kneader, table, KNEADER, { nod, eyes: 'closed' })
      poly(out, [[kneader - 7, table - 20], [kneader + 8, table - 20], [kneader + 10, floor - 1], [kneader - 9, floor - 1]], LINEN)
      rect(out, kneader - 7, table - 20, 15, 1, LINEN_SHADE)
      rect(out, kneader - 9, floor - 2, 19, 1, LINEN_SHADE)
      for (const side of [-1, 1]) line(out, kneader + side * 6, table - 25, kneader + side * 6, table - 20, 1, LINEN_SHADE)
      paintHat(out, kneader, table - 41 + nod)
      overlay(out, counter)
      const doughX = kneader + push * 1.5
      const flat = push > 0 ? 1 : 0
      ellipse(out, doughX, table - 3 + flat, 11 + flat, 5 - flat, DOUGH)
      ellipse(out, doughX - 3, table - 5 + flat, 5, 1, hex('#fff4dc'))
      for (const side of [-1, 1]) {
        const handX = doughX + side * 6
        const hy = table - 7 + flat + (push * side > 0.5 ? 1 : 0)
        line(out, kneader + side * 12, table - 20, kneader + side * 14, table - 11, 5, mix(KNEADER.top, INK, side === -1 ? 0.2 : 0))
        line(out, kneader + side * 14, table - 11, handX, hy, 4, KNEADER.skin)
        ellipse(out, handX, hy, 2, 2, KNEADER.skin)
      }
      // Puffs of flour
      for (let i = 0; i < 7; i++) {
        const age = (t * 0.3 + i / 7) % 1
        tint(out, kneader + Math.sin(i * 2.4 + age * 2) * (10 + age * 8), table - 8 - age * 16, LINEN, 0.5 * (1 - age))
      }
      light(out, LAMP, 0.34)
    },
  }
}
