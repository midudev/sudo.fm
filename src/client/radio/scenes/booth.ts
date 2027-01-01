/** Radio: the late show, on air. */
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
import { paintBust, type Person } from './people.ts'
import { paintLights, paintSteam, skyline, visibleLights } from './props.ts'
import { paintBoards } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const FOAM = hex('#4a2f58')
const FOAM_LIGHT = hex('#664270')
const FOAM_DARK = hex('#2b1a38')
const WOOD = hex('#8d5544')
const WOOD_LIGHT = hex('#c98258')
const INK = hex('#170f20')
const AIR = hex('#ff5340')
const AMBER = hex('#ffc46b')
const METAL = hex('#8b8fa8')

const HOST: Person = { skin: hex('#d99a6e'), hair: hex('#2a1a24'), top: hex('#e0a63f'), style: 'curly', headphones: true }
const GUEST: Person = { skin: hex('#eeb48c'), hair: hex('#a5532f'), top: hex('#3f8f92'), style: 'beard', headphones: true }

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
}

const write = (p: Pixels, x: number, y: number, text: string, color: Color, size = 2) => {
  let at = x
  for (const letter of text) {
    const rows = LETTERS[letter]
    if (rows) rows.forEach((row, dy) => [...row].forEach((c, dx) => c === '#' && rect(p, at + dx * size, y + dy * size, size, size, color)))
    at += ((rows?.[0]?.length ?? 1) + 1) * size
  }
}

/** Foam wedges, every other one turned around. */
const paintFoam = (p: Pixels, x0: number, y0: number, cols: number, rows: number) => {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * 18
      const y = y0 + r * 18
      rect(p, x, y, 17, 17, FOAM)
      for (let i = 0; i < 17; i++) {
        const tone = i % 6 < 2 ? FOAM_LIGHT : i % 6 > 3 ? FOAM_DARK : FOAM
        if ((r + c) % 2 === 0) rect(p, x + i, y, 1, 17, tone)
        else rect(p, x, y + i, 17, 1, tone)
      }
    }
  }
}

const paintMic = (out: Pixels, x: number, y: number, baseX: number, baseY: number) => {
  const elbowX = (x + baseX) / 2 + Math.sign(baseX - x) * 12
  const elbowY = y - 20
  line(out, baseX, baseY, elbowX, elbowY, 2, INK)
  line(out, elbowX, elbowY, x, y - 7, 2, INK)
  line(out, baseX - 1, baseY, elbowX - 1, elbowY, 1, METAL)
  line(out, elbowX, elbowY - 1, x, y - 8, 1, METAL)
  disc(out, elbowX, elbowY, 2, METAL)
  rect(out, x - 4, y - 6, 9, 12, hex('#3a3a4f'))
  rect(out, x - 4, y - 6, 2, 12, METAL)
  for (let dy = -4; dy < 1; dy += 2) rect(out, x - 2, y + dy, 6, 1, INK)
  rect(out, x - 3, y + 6, 7, 2, INK)
  rect(out, x + 2, y + 3, 1, 1, AIR)
}

export const createBooth: SceneFactory = (w, h) => {
  const desk = Math.round(h * 0.72)
  const cx = Math.round(w / 2)
  const gap = Math.round(Math.min(62, w * 0.22))
  const wall = Math.round(Math.max(18, desk - 150 - Math.max(0, h - 260) * 0.5))

  // ── The city outside ──
  const win = { x: cx - 82, y: wall + 12, w: 164, h: desk - wall - 44 }
  const outside = createPixels(w, h)
  gradient(outside, win.y, win.y + win.h, ['#0e1136', '#232058', '#4b3377', '#8b4f86'], 14)
  const city = createPixels(w, h)
  const base = win.y + win.h
  const lights = [
    ...skyline(city, { seed: 71, base, min: win.h * 0.32, max: win.h * 0.62, color: hex('#3a2a66'), light: hex('#b58fae'), lit: 0.14 }),
    ...skyline(city, { seed: 18, base, min: win.h * 0.14, max: win.h * 0.4, color: hex('#221a48'), light: hex('#ffc987'), lit: 0.24 }),
  ]
  const blinking = visibleLights(city, lights)
  // The mast that carries the show
  const mast = cx + 44
  for (let y = win.y + 14; y < base - 20; y++) {
    const half = 1 + Math.floor((y - win.y - 14) / 9)
    rect(city, mast - half, y, 1, 1, hex('#6a4a84'))
    rect(city, mast + half, y, 1, 1, hex('#6a4a84'))
    if (y % 7 === 0) rect(city, mast - half, y, half * 2, 1, hex('#6a4a84'))
    else tint(city, mast - half + (y % 7) * ((half * 2) / 7), y, hex('#6a4a84'), 1)
  }

  // ── The booth ──
  const room = createPixels(w, h)
  gradient(room, 0, desk + 30, ['#1f1329', '#2d1b3a', '#3a2447', '#331f40'], 10)
  rect(room, 0, wall - 5, w, 3, FOAM_DARK)
  rect(room, 0, wall - 6, w, 1, FOAM_LIGHT)
  const columns = Math.ceil((cx - 96) / 18) + 1
  const foamRows = Math.floor((desk - wall - 20) / 18)
  if (columns > 0) {
    paintFoam(room, cx - 98 - columns * 18, wall + 4, columns, foamRows)
    paintFoam(room, cx + 98, wall + 4, columns, foamRows)
  }
  rect(room, win.x - 5, win.y - 5, win.w + 10, win.h + 10, WOOD)
  rect(room, win.x - 5, win.y - 5, win.w + 10, 1, WOOD_LIGHT)
  rect(room, win.x - 2, win.y - 2, win.w + 4, win.h + 4, hex('#5a3038'))
  rect(room, win.x, win.y, win.w, win.h, 0)
  for (const dx of [54, 109]) rect(room, win.x + dx, win.y, 2, win.h, hex('#5a3038'))

  // Shelf with tapes and a plant, for wide windows
  const shelf = cx + 108
  rect(room, shelf, desk - 44, 88, 3, WOOD)
  rect(room, shelf, desk - 44, 88, 1, WOOD_LIGHT)
  const rng = createRng(21)
  for (let i = 0; i < 15; i++) {
    const tall = 15 + Math.floor(rng() * 3)
    const color = ['#c9584c', '#e0a75a', '#5f8f8a', '#7d6aa3', '#d9c7a8'].map(hex)[Math.floor(rng() * 5)]!
    rect(room, shelf + 4 + i * 4, desk - 44 - tall, 3, tall, color)
    rect(room, shelf + 4 + i * 4, desk - 40 - tall, 3, 2, mix(color, INK, 0.4))
  }
  rect(room, shelf + 70, desk - 51, 11, 7, hex('#c9705a'))
  for (let i = -3; i <= 3; i++) line(room, shelf + 75, desk - 51, shelf + 75 + i * 4, desk - 66 + Math.abs(i) * 3, 2, i % 2 === 0 ? hex('#3f8a5c') : hex('#63b07a'))
  // Gold record
  const gold = cx - 142
  rect(room, gold - 15, desk - 92, 31, 31, INK)
  rect(room, gold - 15, desk - 92, 31, 1, WOOD_LIGHT)
  disc(room, gold, desk - 77, 12, hex('#d9a441'))
  disc(room, gold, desk - 77, 8, hex('#f3cb72'))
  disc(room, gold, desk - 77, 4, hex('#c9584c'))
  disc(room, gold, desk - 77, 1, INK)
  // Rack with the transmitter
  rect(room, gold - 24, desk - 46, 48, 60, INK)
  for (let i = 0; i < 4; i++) {
    rect(room, gold - 21, desk - 43 + i * 11, 42, 9, hex('#34304a'))
    rect(room, gold - 21, desk - 43 + i * 11, 42, 1, hex('#5a5678'))
    for (let k = 0; k < 3; k++) disc(room, gold - 16 + k * 7, desk - 38 + i * 11, 1, METAL)
  }

  const floor = desk + 30
  paintBoards(room, floor, ['#4f3038', '#3a222f', '#281726', '#1a101c', '#120b15'], 5)

  // ── The desk ──
  const left = cx - Math.round(Math.min(w * 0.46, 132))
  const right = cx + Math.round(Math.min(w * 0.46, 132))
  const table = createPixels(w, h)
  rect(table, left, desk, right - left, 5, WOOD)
  rect(table, left, desk, right - left, 1, WOOD_LIGHT)
  poly(table, [[left + 6, desk + 5], [right - 6, desk + 5], [right - 16, floor + 14], [left + 16, floor + 14]], hex('#4d2f3c'))
  rect(table, left + 6, desk + 5, right - left - 12, 2, hex('#33202f'))
  for (let x = left + 20; x < right - 16; x += 14) rect(table, x, desk + 8, 1, floor + 5 - desk, hex('#3d2532'))
  rect(table, left + 16, floor + 12, right - left - 32, 3, INK)
  // Mixing console, sloping towards the host
  const mixer = cx - gap - 30
  poly(table, [[mixer, desk], [mixer + 5, desk - 14], [mixer + 57, desk - 14], [mixer + 62, desk]], hex('#2b2940'))
  rect(table, mixer + 5, desk - 15, 53, 1, hex('#5a5678'))
  poly(table, [[mixer, desk - 2], [mixer + 62, desk - 2], [mixer + 62, desk + 1], [mixer, desk + 1]], INK)
  for (let i = 0; i < 8; i++) {
    rect(table, mixer + 8 + i * 6, desk - 8, 1, 6, INK)
    rect(table, mixer + 7 + i * 6, desk - 12, 2, 2, [AIR, AMBER, hex('#7fd6a8'), hex('#8fc7ff')][i % 4]!)
  }
  // Laptop with the schedule
  const screen = cx + gap + 36
  poly(table, [[screen - 15, desk - 20], [screen + 14, desk - 20], [screen + 16, desk - 1], [screen - 13, desk - 1]], hex('#3a3850'))
  rect(table, screen - 15, desk - 1, 33, 2, METAL)
  // Cups
  const cup = cx + 2
  rect(table, cup, desk - 7, 7, 7, hex('#f3e6cf'))
  rect(table, cup, desk - 7, 2, 7, hex('#ffffff'))
  rect(table, cup + 7, desk - 6, 1, 4, hex('#f3e6cf'))
  rect(table, cup + 2, desk - 5, 3, 3, AIR)

  // The sign
  const signY = Math.max(4, wall - 36)
  const redLight = bakeGlow(w, h, cx, signY + 11, 120, 70)
  const warm = bakeGlow(w, h, cx, desk - 24, 150, 74)
  const sign = createPixels(w, h)
  rect(sign, cx - 24, 0, 1, signY, INK)
  rect(sign, cx + 24, 0, 1, signY, INK)
  rect(sign, cx - 42, signY, 84, 22, INK)
  rect(sign, cx - 40, signY + 2, 80, 18, hex('#7a1d22'))
  rect(sign, cx - 40, signY + 2, 80, 1, hex('#b0352f'))
  write(sign, cx - 25, signY + 6, 'ON AIR', hex('#fff0dc'))

  const level = (t: number, seed: number) => clamp(0.25 + noise(t * 3.1, seed, 31) * 0.8 - noise(t * 0.4, seed, 32) * 0.35)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(outside.data)
      paintFlash(out, lightning(t, storm) * 0.28, hex('#e6d8ff'), base)
      overlay(out, city)
      paintLights(out, blinking, t)
      if (t % 2.6 < 0.5) glow(out, mast, win.y + 14, 9, 9, AIR, 0.9)
      // Waves leave the mast
      for (let i = 0; i < 3; i++) {
        const age = (t * 0.28 + i / 3) % 1
        const r = 6 + age * 26
        for (let a = -5; a <= 5; a++) for (const side of [0, Math.PI]) tint(out, mast + Math.cos(side + a * 0.11) * r, win.y + 14 + Math.sin(side + a * 0.11) * r, hex('#ffd6c8'), (1 - age) * 0.4)
      }
      paintRain(out, t, Math.max(rain, storm), hex('#d8c8f0'), base)
      overlay(out, room)
      // Rack lights
      for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
        const on = k < level(t + i * 3, i) * 6
        rect(out, gold + 4 + k * 3, desk - 39 + i * 11, 2, 2, on ? (k > 3 ? AIR : k > 2 ? AMBER : hex('#7fd6a8')) : INK)
      }
      redLight(out, AIR, 0.3 + Math.sin(t * 0.8) * 0.02)
      warm(out, hex('#ffb27a'), 0.24)
      overlay(out, sign)

      // One talks, the other listens, and then they swap
      const turn = Math.sin(t * 0.22) > 0 ? 0 : 1
      for (const [i, who] of [HOST, GUEST].entries()) {
        const x = cx + (i === 0 ? -gap : gap)
        const talking = i === turn
        const nod = talking ? (noise(t * 1.4, i, 8) > 0.62 ? 1 : 0) : Math.sin(t * 1.1 + i) > 0.75 ? 1 : 0
        poly(out, [[x - 13, desk], [x - 15, desk - 28], [x - 10, desk - 33], [x + 11, desk - 33], [x + 16, desk - 28], [x + 14, desk]], hex('#2a2136'))
        paintBust(out, x, desk - 1, who, { nod })
        if (talking && noise(t * 5, 3, 9) > 0.45) rect(out, x - 1, desk - 33 + nod, 3, 2, hex('#6a2430'))
        // Hands move with the words
        const wave = talking ? Math.round(Math.sin(t * 1.9) * 3) : 0
        const hx = x + (i === 0 ? 17 : -17)
        line(out, x + (i === 0 ? 11 : -11), desk - 18, hx, desk - 8 - wave, 5, mix(who.top, INK, 0.15))
        ellipse(out, hx + (i === 0 ? 1 : -1), desk - 11 - wave, 2, 3, who.skin)
      }
      overlay(out, table)
      for (let i = 0; i < 8; i++) {
        const push = Math.round(noise(t * 0.12 + i * 9, i, 44) * 4)
        rect(out, mixer + 7 + i * 6, desk - 7 + push, 3, 2, hex('#e6e0ee'))
      }
      for (let i = 0; i < 24; i++) {
        const tall = Math.round(1 + level(t + i * 0.13, 7 + (i % 5)) * 9)
        rect(out, screen - 11 + i, desk - 10 - tall / 2, 1, tall, i < 13 ? AIR : hex('#8b7ea8'))
      }
      paintSteam(out, cup + 1, desk - 9, t, hex('#ffe9dc'), 12)
      paintMic(out, cx - gap + 15, desk - 27, cx - gap + 46, desk)
      paintMic(out, cx + gap - 15, desk - 27, cx + gap - 46, desk)
    },
  }
}
