/** Ramen: the last stall open in a back alley. */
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
  noise,
  overlay,
  paintFlash,
  paintRain,
  rect,
  reflect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { GREY, paintSleepingCat, skyline } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const RA = ['.#####.', '.......', '#######', '......#', '.....#.', '....#..', '..##...']
const DASH = ['.......', '.......', '.......', '#######', '.......', '.......', '.......']
const BAR = ['...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...#...']
const ME = ['.....#.', '.....#.', '..#.#..', '...##..', '...##..', '..#..#.', '##.....']
const N = ['#......', '.#....#', '......#', '.....#.', '....#..', '..##...', '##.....']

const WARM = hex('#ffc778')
const RED = hex('#d8433a')
const INK = hex('#150f20')

const glyph = (p: Pixels, x: number, y: number, rows: readonly string[], color: Color) => {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) if (row[dx] === '#') rect(p, x + dx, y + dy, 1, 1, color)
  })
}

export const createRamen: SceneFactory = (w, h) => {
  const street = Math.round(h * 0.75)
  const cx = Math.round(w / 2)
  const roof = street - 94
  const counter = street - 37

  const back = createPixels(w, h)
  gradient(back, 0, street, ['#0a0b1e', '#12112c', '#1f183e', '#34214c', '#54304f'], 16)
  skyline(back, { seed: 91, base: street, min: h * 0.2, max: h * 0.42, color: hex('#1b1634'), light: hex('#8a5f5c'), lit: 0.05, darkBelow: street - 60 })
  glow(back, cx, street - 50, 150, 100, hex('#e8825a'), 0.3)

  // The alley: a building on each side
  const alley = Math.round(Math.min(w * 0.44, 102))
  const rng = createRng(5)
  for (const side of [-1, 1]) {
    const edge = cx + side * alley
    const from = side === -1 ? 0 : edge
    const width = side === -1 ? edge : w - edge
    const top = Math.round(h * (side === -1 ? 0.16 : 0.24))
    rect(back, from, top, width, street - top, hex('#17122a'))
    rect(back, side === -1 ? edge - 2 : edge, top, 2, street - top, hex('#2c2142'))
    rect(back, side === -1 ? from : edge - 2, top, width + 2, 3, hex('#2c2142'))
    for (let y = top + 14; y < street - 48; y += 27) {
      for (let i = 0; i < width / 30; i++) {
        const x = side === -1 ? edge - 26 - i * 30 : edge + 12 + i * 30
        const lit = rng() < 0.22
        rect(back, x - 1, y - 1, 16, 17, hex('#0e0a1c'))
        rect(back, x, y, 14, 15, lit ? hex('#b9794e') : hex('#221a38'))
        if (lit) rect(back, x, y, 14, 5, hex('#dba263'))
        rect(back, x + 6, y, 1, 15, hex('#0e0a1c'))
        rect(back, x - 2, y + 16, 18, 1, hex('#2c2142'))
      }
    }
    // Shutters on the ground floor
    rect(back, from, street - 40, width, 2, hex('#2c2142'))
    for (let y = street - 36; y < street; y += 3) rect(back, from, y, width, 1, hex('#1f1834'))
  }
  // Power lines
  for (let i = 0; i < 4; i++) {
    for (let x = 0; x < w; x++) {
      const k = (x / w) * 2 - 1
      rect(back, x, h * (0.13 + i * 0.022) + (1 - k * k) * (9 + i * 4) + k * i * 3, 1, 1, hex('#0c0919'))
    }
  }

  // Vertical sign on the left, a bowl on the right
  const signX = cx - alley - 9
  const signY = Math.round(h * 0.3)
  glow(back, signX + 7, signY + 22, 40, 48, hex('#ff5a4a'), 0.4)
  rect(back, signX, signY, 15, 46, hex('#2a1020'))
  rect(back, signX + 1, signY + 1, 13, 44, hex('#e04a3e'))
  for (const [i, rows] of [RA, BAR, ME, N].entries()) glyph(back, signX + 4, signY + 4 + i * 10, rows, hex('#fff2d2'))
  const bowlX = cx + alley + 3
  const bowlY = Math.round(h * 0.42)
  glow(back, bowlX, bowlY, 34, 34, hex('#48d8c8'), 0.34)
  disc(back, bowlX, bowlY, 12, hex('#0d2a33'))
  disc(back, bowlX, bowlY, 11, hex('#1b5a60'))
  poly(back, [[bowlX - 8, bowlY], [bowlX + 9, bowlY], [bowlX + 5, bowlY + 7], [bowlX - 4, bowlY + 7]], hex('#8ff5e0'))
  line(back, bowlX - 1, bowlY - 1, bowlX + 5, bowlY - 8, 1, hex('#8ff5e0'))
  line(back, bowlX + 2, bowlY - 1, bowlX + 7, bowlY - 6, 1, hex('#8ff5e0'))

  // Wet asphalt under everything
  const asphalt = ['#2a2038', '#1f182e', '#161124', '#0f0b1a', '#0a0713'].map(hex)
  for (let y = street; y < h; y++) {
    for (let x = 0; x < w; x++) back.data[y * w + x] = asphalt[clamp(Math.floor(((y - street) / (h - street)) * 4.5 + dither(x, y)), 0, 4)]!
  }

  // ── The stall ──
  const stall = createPixels(w, h)
  rect(stall, cx - 70, roof + 12, 141, counter - roof - 12, hex('#e79a52'))
  for (let y = roof + 12; y < counter; y++) {
    for (let x = cx - 70; x <= cx + 70; x++) {
      const light = 1 - Math.hypot((x - cx) / 82, (y - roof - 26) / 44)
      const step = Math.floor(clamp(light) * 4 + dither(x, y))
      stall.data[y * w + x] = ['#b9663f', '#d9844a', '#f0a95c', '#ffcb7c', '#ffe3a4'].map(hex)[step]!
    }
  }
  // Shelf, bottles and the menu on strips of paper
  rect(stall, cx - 66, counter - 16, 44, 2, hex('#7b3f34'))
  for (const [i, color] of ['#4f8a6a', '#7b3f34', '#3f6a8a', '#c9584c', '#4f8a6a', '#8a5f32'].entries()) {
    rect(stall, cx - 63 + i * 7, counter - 24 + (i % 2), 4, 8 - (i % 2), hex(color))
    rect(stall, cx - 62 + i * 7, counter - 27 + (i % 2), 2, 3, hex(color))
  }
  for (let i = 0; i < 4; i++) {
    rect(stall, cx + 36 + i * 8, counter - 25, 5, 15, hex('#fff2d2'))
    for (let y = 0; y < 5; y++) rect(stall, cx + 37 + i * 8, counter - 23 + y * 2.4, 3, 1, i === 1 ? RED : hex('#6b4038'))
  }
  // Roof and posts
  for (const side of [-1, 1]) rect(stall, cx + side * 72 - 2, roof + 10, 5, street - roof - 10, hex('#4a2a2c'))
  poly(stall, [[cx - 90, roof + 13], [cx - 76, roof - 3], [cx + 77, roof - 3], [cx + 91, roof + 13]], hex('#2b3566'))
  for (let i = -8; i <= 8; i++) line(stall, cx + i * 9.4, roof - 2, cx + i * 11, roof + 12, 1, hex('#1f2650'))
  rect(stall, cx - 76, roof - 4, 153, 2, hex('#4a5a96'))
  rect(stall, cx - 91, roof + 12, 183, 3, hex('#3b2230'))
  rect(stall, cx - 91, roof + 15, 183, 1, hex('#a5563f'))
  // Counter and front boards
  rect(stall, cx - 78, counter, 157, 2, hex('#f0b06a'))
  rect(stall, cx - 78, counter + 2, 157, 3, hex('#a5563f'))
  rect(stall, cx - 74, counter + 5, 149, street - counter - 11, hex('#5a2f30'))
  for (let x = cx - 74; x < cx + 75; x += 12) rect(stall, x, counter + 5, 1, street - counter - 11, hex('#43222a'))
  rect(stall, cx - 74, counter + 5, 149, 2, hex('#43222a'))
  rect(stall, cx - 68, street - 6, 137, 3, INK)
  for (const side of [-1, 1]) {
    disc(stall, cx + side * 58, street - 6, 7, INK)
    disc(stall, cx + side * 58, street - 6, 5, hex('#6b4038'))
    disc(stall, cx + side * 58, street - 6, 2, INK)
  }
  // Crates for the cat
  const crate = cx + Math.min(alley - 2, 106)
  rect(stall, crate - 12, street - 13, 25, 14, hex('#6b4038'))
  for (const y of [13, 8, 3]) rect(stall, crate - 12, street - y, 25, 1, hex('#a5664a'))
  rect(stall, crate - 12, street - 13, 1, 14, hex('#a5664a'))
  rect(stall, crate + 12, street - 13, 1, 14, hex('#3a2028'))

  const spill = bakeGlow(w, h, cx, street - 4, 128, 40, street)

  const paintGuest = (out: Pixels, x: number, coat: Color, hair: Color, t: number) => {
    const lean = Math.sin(t * 0.5 + x) > 0.72 ? 1 : 0
    const seat = street - 15
    rect(out, x - 6, seat, 13, 3, hex('#8a3a3a'))
    rect(out, x - 5, seat + 3, 2, 15, INK)
    rect(out, x + 4, seat + 3, 2, 15, INK)
    rect(out, x - 5, seat + 10, 11, 1, INK)
    poly(out, [[x - 9, seat + 1], [x - 8, seat - 17], [x - 4, seat - 21], [x + 5, seat - 21], [x + 9, seat - 17], [x + 10, seat + 1]], coat)
    rect(out, x - 8, seat - 18, 1, 16, mix(coat, WARM, 0.45))
    rect(out, x + 8, seat - 18, 1, 16, mix(coat, WARM, 0.45))
    rect(out, x, seat - 17, 1, 17, mix(coat, INK, 0.4))
    disc(out, x, seat - 27 + lean, 6, hair)
    for (const side of [-1, 1]) rect(out, x + side * 6, seat - 30 + lean, 1, 6, mix(hair, WARM, 0.6))
    rect(out, x - 2, seat - 22 + lean, 5, 2, hex('#b9775a'))
  }

  const paintChef = (out: Pixels, t: number) => {
    const x = cx + 17
    const bob = Math.sin(t * 1.7) > 0.3 ? 1 : 0
    rect(out, x - 8, counter - 12, 17, 12, hex('#f4ead8'))
    rect(out, x + 5, counter - 12, 4, 12, hex('#cdb7a8'))
    rect(out, x - 1, counter - 12, 3, 3, hex('#c98a68'))
    disc(out, x, counter - 17 + bob, 5, hex('#dba07a'))
    rect(out, x - 5, counter - 23 + bob, 11, 4, hex('#f8f4ea'))
    rect(out, x - 5, counter - 20 + bob, 11, 1, RED)
    rect(out, x - 3, counter - 17 + bob, 2, 1, INK)
    rect(out, x + 2, counter - 17 + bob, 2, 1, INK)
    // Stirs the broth
    const stir = Math.sin(t * 1.7) * 3
    line(out, x - 7, counter - 10, x - 15 + stir, counter - 12, 3, hex('#f4ead8'))
    line(out, x - 16 + stir, counter - 16, x - 18 + stir * 0.6, counter - 6, 1, hex('#7b3f34'))
  }

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      // The bowl sign hums and, once in a while, blinks
      if (t % 13 < 0.25) glow(out, bowlX, bowlY, 13, 13, INK, 0.8)
      paintFlash(out, lightning(t, storm) * 0.2, hex('#e6e2ff'), street)
      overlay(out, stall)
      paintChef(out, t)
      // Stockpot
      rect(out, cx - 13, counter - 10, 19, 10, hex('#8f93a8'))
      rect(out, cx - 13, counter - 10, 4, 10, hex('#c9ccda'))
      rect(out, cx - 14, counter - 11, 21, 2, hex('#dfe2ec'))

      // Noren, one character on each cloth
      for (const [i, rows] of [RA, DASH, ME, N].entries()) {
        const x = cx - 68 + i * 34
        const top = roof + 16
        const swing = Math.sin(t * 0.9 + i * 0.8) * 1.3
        for (let y = 0; y < 18; y++) {
          const shift = Math.round(swing * (y / 18) ** 2)
          rect(out, x + shift, top + y, 33, 1, y > 15 ? hex('#a92f33') : RED)
          rect(out, x + shift + 9, top + y, 1, 1, hex('#b9373a'))
          rect(out, x + shift + 24, top + y, 1, 1, hex('#b9373a'))
        }
        ellipse(out, x + 16 + swing * 0.3, top + 9, 6.5, 6, hex('#fff2d2'))
        glyph(out, Math.round(x + 13 + swing * 0.3), top + 6, rows, RED)
      }

      // Steam climbs out over the cloth
      for (let i = 0; i < 9; i++) {
        const age = (t * 0.15 + i / 9) % 1
        const x = cx - 4 + Math.sin(age * 5 + i * 1.7) * (3 + age * 9)
        const y = counter - 12 - age * 74
        const r = 2 + age * 7
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d = Math.hypot(dx, dy) / r
            if (d < 1 && (1 - d) * (1 - age) * 1.2 > dither(x + dx, y + dy)) tint(out, x + dx, y + dy, hex('#fff0dc'), 0.3)
          }
        }
      }

      for (const side of [-1, 1]) {
        const swing = Math.sin(t * 0.8 + side) * 1.2
        const x = Math.round(cx + side * 83 + swing)
        const y = roof + 20
        glow(out, x, y + 9, 30, 30, hex('#ff7a4a'), 0.34)
        line(out, cx + side * 83, roof + 15, x, y, 1, INK)
        ellipse(out, x, y + 9, 6, 8, hex('#e8503c'))
        ellipse(out, x - 1, y + 9, 3, 6, hex('#ff9a5c'))
        for (let i = 3; i < 17; i += 3) rect(out, x - 6, y + i, 13, 1, hex('#c03a34'))
        rect(out, x - 3, y, 7, 2, INK)
        rect(out, x - 3, y + 17, 7, 2, INK)
      }

      paintGuest(out, cx - 46, hex('#2e3a5e'), hex('#2a1a22'), t)
      paintGuest(out, cx - 21, hex('#5a3048'), hex('#4a2a26'), t + 4)
      paintGuest(out, cx + 46, hex('#33473f'), hex('#1e1620'), t + 9)
      paintSleepingCat(out, crate, street - 13, 0.6, t, GREY, -1)
      spill(out, WARM, 0.2)
      reflect(out, street + 4, t, hex('#0a0713'), { near: 0.3, far: 0.93, sway: 1 })
      // Puddles catch the light
      for (let y = street + 5; y < h; y += 2) {
        for (let x = 0; x < w; x++) if (noise(x / 26, y / 3, 47) > 0.68) tint(out, x, y, hex('#ffb37a'), 0.1 * (1 - (y - street) / (h - street)))
      }
      paintRain(out, t, Math.max(rain, storm), hex('#d9cdf0'))
    },
  }
}
