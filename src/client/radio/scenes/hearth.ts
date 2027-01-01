/** Chimenea: a beagle asleep on the rug, as close to the fire as it can get. */
import {
  bakeGlow,
  clamp,
  createPixels,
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
  tint,
  type Color,
  type SceneFactory,
} from './pixels.ts'
import { fireLevel, FIRELIGHT, paintFire, paintSleepingDog, paintSparks } from './props.ts'
import { ellipse, line } from './shapes.ts'

const WALL = hex('#271820')
const WALL_DARK = hex('#1b1019')
const BRICKS = ['#6e3f3a', '#7d4a40', '#623633'].map(hex)
const MORTAR = hex('#3b2227')
const WOOD = hex('#8a5740')
const WOOD_DARK = hex('#4d2e2b')

export const createHearth: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.7)
  const cx = Math.round(w * 0.5 - Math.min(18, w * 0.04))
  const mantel = floor - 92
  const dogX = cx + 30

  const night = createPixels(w, h)
  gradient(night, 0, floor, ['#0f1a38', '#1d3159', '#35507f'], 9)

  const room = createPixels(w, h)
  for (let y = 0; y < floor; y++) {
    for (let x = 0; x < w; x++) {
      const k = 0.25 + clamp(1 - y / floor) * 0.6 + (x % 17 === 0 ? 0.5 : 0)
      room.data[y * w + x] = k > dither(x, y) ? WALL_DARK : WALL
    }
  }

  const brick = (x0: number, y0: number, bw: number, bh: number, shade: number) => {
    rect(room, x0, y0, bw, bh, mix(MORTAR, WALL_DARK, shade))
    for (let row = 0; row * 6 < bh; row++) {
      for (let x = row % 2 === 0 ? 0 : -6; x < bw; x += 12) {
        const from = Math.max(0, x)
        const to = Math.min(bw, x + 11)
        const tone = BRICKS[Math.floor(noise(x * 3.1, row * 5.7, 2) * 3)] ?? BRICKS[0]!
        if (to > from) rect(room, x0 + from, y0 + row * 6, to - from, Math.min(5, bh - row * 6), mix(tone, WALL_DARK, shade))
      }
    }
  }
  brick(cx - 46, 0, 92, mantel, 0.55)
  brick(cx - 60, mantel, 120, floor - mantel, 0.12)

  // Mantelpiece and what stands on it
  rect(room, cx - 70, mantel - 2, 140, 8, WOOD)
  rect(room, cx - 70, mantel - 2, 140, 1, mix(WOOD, FIRELIGHT, 0.4))
  rect(room, cx - 66, mantel + 6, 132, 3, WOOD_DARK)
  const stand = mantel - 2
  ellipse(room, cx, stand - 11, 10, 10, WOOD)
  ellipse(room, cx, stand - 11, 7, 7, hex('#ecd9b4'))
  line(room, cx, stand - 11, cx, stand - 16, 1, WOOD_DARK)
  line(room, cx, stand - 11, cx + 3, stand - 9, 1, WOOD_DARK)
  rect(room, cx - 9, stand - 2, 19, 2, WOOD)
  for (const [x, ch] of [[cx - 52, 15], [cx - 44, 10]] as const) {
    rect(room, x, stand - ch, 5, ch, hex('#dcc8a6'))
    rect(room, x, stand - ch, 1, ch, hex('#f4e6c8'))
  }
  rect(room, cx + 40, stand - 9, 12, 9, hex('#4f6f6a'))
  for (let i = -3; i <= 3; i++) line(room, cx + 46, stand - 9, cx + 46 + i * 3.4, stand - 23 + Math.abs(i) * 2.4, 2, hex(i % 2 === 0 ? '#5b8a5f' : '#46704f'))

  // Firebox
  const mouth = { x: cx - 33, y: floor - 62, w: 66 }
  for (let y = mouth.y - 5; y < floor; y++) {
    const arch = y < mouth.y + 9 ? Math.round(33 - Math.sqrt(Math.max(0, 1 - ((mouth.y + 9 - y) / 14) ** 2)) * 33) : 0
    rect(room, mouth.x + arch, y, mouth.w - arch * 2, 1, hex('#1a0c10'))
  }
  glow(room, cx, floor - 16, 34, 48, hex('#a63a20'), 0.85, mouth.y, floor)
  rect(room, cx - 66, floor - 4, 132, 5, hex('#5a4348'))
  rect(room, cx - 66, floor - 4, 132, 1, hex('#8d6a62'))

  // Snowy window on the left, bookcase on the right: wide screens only see them
  const wx = cx - 158
  const wy = mantel - 14
  rect(room, wx - 4, wy - 4, 62, 66, WOOD_DARK)
  rect(room, wx, wy, 54, 58, 0)
  rect(room, wx + 26, wy, 2, 58, WOOD_DARK)
  rect(room, wx, wy + 26, 54, 2, WOOD_DARK)
  rect(room, wx - 7, wy + 58, 68, 4, WOOD)
  const sx = cx + 98
  rect(room, sx, mantel - 34, 74, floor - mantel + 34, WOOD_DARK)
  const tones = ['#7e4740', '#8d6b45', '#47615f', '#584a70', '#8a7a64']
  for (let row = 0; row < 4; row++) {
    const y = mantel - 30 + row * 31
    rect(room, sx + 4, y, 66, 27, hex('#1f1219'))
    let x = sx + 6
    for (let i = 0; x < sx + 62 - (row % 2) * 16; i++) {
      const bw = 3 + ((i * 5 + row) % 3)
      const bh = 15 + ((i * 7 + row * 3) % 9)
      rect(room, x, y + 27 - bh, bw, bh, mix(hex(tones[(i * 3 + row) % 5]!), WALL_DARK, 0.35))
      x += bw + 1
    }
  }

  // Floorboards and rug
  const boards: readonly [Color, Color] = [hex('#3c2428'), hex('#1d1118')]
  for (let y = floor; y < h; y++) {
    const k = clamp((y - floor) / (h - floor)) * 1.25
    for (let x = 0; x < w; x++) room.data[y * w + x] = k > dither(x, y) ? boards[1] : boards[0]
  }
  for (const y of [7, 17, 30, 47]) rect(room, 0, floor + y, w, 1, hex('#1d1118'))
  const rugY = floor + 21
  ellipse(room, cx + 12, rugY, 112, 15, hex('#5c2230'))
  ellipse(room, cx + 12, rugY, 104, 13, hex('#c08a5a'))
  ellipse(room, cx + 12, rugY, 101, 12, hex('#8c3540'))
  ellipse(room, cx + 12, rugY, 82, 8, hex('#a84a48'))
  // Firewood
  for (const [dx, dy] of [[0, 0], [9, 0], [18, 0], [4, -8], [13, -8]] as const) {
    ellipse(room, cx - 98 + dx, floor - 3 + dy, 4, 4, hex('#6b4234'))
    ellipse(room, cx - 98 + dx, floor - 3 + dy, 2, 2, hex('#b98a62'))
  }

  const roomLight = bakeGlow(w, h, cx, floor - 8, 190, 120)
  const floorLight = bakeGlow(w, h, cx, floor + 12, 130, 26, floor)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(night.data)
      paintFlash(out, lightning(t, storm) * 0.35, hex('#dce6ff'), floor)
      if (rain > 0 || storm > 0) paintRain(out, t, Math.max(rain, storm), hex('#b9cbee'), floor)
      else {
        for (let i = 0; i < 26; i++) {
          const y = wy + ((i * 37.7 + t * (5 + (i % 4))) % 58)
          tint(out, wx + ((i * 23.3 + Math.sin(t * 0.5 + i) * 3) % 54), y, hex('#e6eefc'), 0.75)
        }
      }
      overlay(out, room)

      const level = fireLevel(t)
      roomLight(out, FIRELIGHT, 0.3 * level)
      floorLight(out, FIRELIGHT, 0.42 * level)
      paintFire(out, cx, floor - 9, 44, 44, t)
      line(out, cx - 20, floor - 6, cx + 16, floor - 10, 5, hex('#3a1f1c'))
      line(out, cx - 16, floor - 10, cx + 20, floor - 6, 5, hex('#52302a'))
      rect(out, cx - 14, floor - 7, 9, 1, hex('#ff8a3c'))
      rect(out, cx + 4, floor - 8, 8, 1, hex('#ff8a3c'))
      paintSparks(out, cx, floor - 34, 24, t, 5)
      // Candle flames
      for (const [x, ch] of [[cx - 50, 17], [cx - 42, 12]] as const) {
        glow(out, x, stand - ch - 1, 15, 15, hex('#ffd995'), 0.5)
        rect(out, x, stand - ch - 2, 1, 3, hex('#ffe9b4'))
      }

      ellipse(out, dogX + 2, rugY + 3, 45, 3, hex('#5c2230'))
      paintSleepingDog(out, dogX, rugY + 3, 1.7, t, -1)
    },
  }
}
