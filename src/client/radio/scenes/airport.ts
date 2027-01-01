/** Aeropuerto: one last email at the gate while the planes come and go. */
import {
  clamp,
  createClouds,
  createPixels,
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
  scroll,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { facingPen, paintPasserby, paintShadow, paintSide, type Figure } from './figures.ts'
import { skyline } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const STEEL = hex('#1c2340')
const STEEL_LIGHT = hex('#45507c')
const AMBER = hex('#ffc46b')
const WHITE = hex('#f4ecea')
const BELLY = hex('#b79bb4')
const TAIL = hex('#e2604c')

const WORKER: Figure = {
  skin: hex('#e2a07a'),
  hair: hex('#3a2028'),
  top: hex('#3f8f92'),
  trousers: hex('#39406b'),
  shoes: hex('#f3e6cf'),
  style: 'bun',
  headphones: true,
}

/** Parked at the gate, nose to the left. `y` is the apron. */
const paintAirliner = (p: Pixels, x: number, y: number) => {
  const body = y - 27
  // Tail
  poly(p, [[x + 132, body - 6], [x + 152, body - 42], [x + 166, body - 42], [x + 164, body - 4]], TAIL)
  poly(p, [[x + 138, body - 6], [x + 155, body - 38], [x + 158, body - 38], [x + 146, body - 6]], hex('#f59a6c'))
  poly(p, [[x + 142, body - 1], [x + 182, body - 9], [x + 184, body - 6], [x + 156, body + 4]], BELLY)
  // Fuselage
  poly(p, [[x + 6, body - 9], [x + 24, body - 13], [x + 130, body - 13], [x + 168, body - 7], [x + 168, body - 3], [x + 128, body + 11], [x + 20, body + 11], [x + 4, body + 6], [x - 1, body - 1]], WHITE)
  poly(p, [[x + 2, body + 3], [x + 148, body + 3], [x + 128, body + 11], [x + 20, body + 11], [x + 5, body + 7]], BELLY)
  rect(p, x + 3, body + 1, 158, 2, TAIL)
  poly(p, [[x + 7, body - 7], [x + 16, body - 10], [x + 17, body - 5], [x + 5, body - 4]], STEEL)
  for (let i = 0; i < 17; i++) rect(p, x + 32 + i * 6, body - 6, 3, 4, i % 5 === 2 ? hex('#5a5a86') : hex('#ffdc9a'))
  for (const dx of [24, 136]) rect(p, x + dx, body - 8, 4, 10, hex('#cdbccb'))
  // Wing and engine
  poly(p, [[x + 62, body + 5], [x + 90, body + 5], [x + 128, body + 15], [x + 122, body + 17], [x + 78, body + 12]], hex('#8d7796'))
  rect(p, x + 62, body + 5, 30, 1, WHITE)
  ellipse(p, x + 74, body + 15, 11, 5, hex('#d8c6d2'))
  ellipse(p, x + 65, body + 15, 2, 5, STEEL)
  // Wheels
  for (const dx of [22, 84, 92]) {
    rect(p, x + dx, body + 11, 2, 12, STEEL)
    disc(p, x + dx + 1, y - 3, 3, hex('#171a30'))
  }
}

/** Far away, climbing. */
const paintClimbing = (out: Pixels, x: number, y: number, t: number) => {
  const color = hex('#5b416f')
  line(out, x - 15, y + 4, x + 13, y - 4, 4, color)
  poly(out, [[x - 16, y + 4], [x - 21, y - 5], [x - 17, y - 5], [x - 10, y + 2]], color)
  poly(out, [[x - 2, y], [x - 12, y + 9], [x - 8, y + 9], [x + 6, y - 1]], mix(color, STEEL, 0.4))
  rect(out, x + 14, y - 5, 2, 2, hex('#fff6dc'))
  if (t % 1.6 < 0.2) glow(out, x - 20, y - 6, 5, 5, hex('#ff6a5a'), 0.9)
}

const DIGITS = 5
const paintBoard = (p: Pixels, x: number, y: number) => {
  rect(p, x, y, 92, 46, hex('#0f1326'))
  rect(p, x, y, 92, 1, STEEL_LIGHT)
  rect(p, x + 4, y + 4, 30, 3, AMBER)
  poly(p, [[x + 82, y + 3], [x + 88, y + 6], [x + 82, y + 9]], AMBER)
}

export const createAirport: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w / 2)
  const apron = floor - 24
  const top = Math.round(Math.max(20, h * 0.09))

  const sky = createPixels(w, h)
  gradient(sky, 0, apron, ['#33346e', '#5f4b8b', '#a0628f', '#e0848a', '#f9b17f', '#ffdf9f'], 20)
  const sunX = cx - Math.round(Math.min(w * 0.22, 104))
  glow(sky, sunX, apron - 30, 120, 84, hex('#fff0bd'), 0.6)
  disc(sky, sunX, apron - 30, 12, hex('#fff6d6'))
  const clouds = createClouds(w, 60, 61, 0.35, (y, density) => mix(hex('#b06c97'), hex('#ffd0a0'), clamp(y / 60 + density)))

  const field = createPixels(w, h)
  skyline(field, { seed: 31, base: apron - 12, min: 5, max: 17, color: hex('#8b5c86'), light: hex('#ffcf9a'), lit: 0.12 })
  rect(field, 0, apron - 13, w, 7, hex('#5d4a78'))
  rect(field, 0, apron - 6, w, h, hex('#6b5680'))
  for (let y = apron - 6; y < floor; y++) for (let x = 0; x < w; x++) if (clamp((y - apron + 6) / 30) > dither(x, y)) field.data[y * w + x] = hex('#544674')
  for (let x = 0; x < w; x += 16) rect(field, x, apron - 9, 8, 1, hex('#f3d9a0'))
  // Control tower
  const tower = cx - Math.round(Math.min(w * 0.42, 176))
  poly(field, [[tower - 4, apron - 10], [tower - 3, apron - 78], [tower + 4, apron - 78], [tower + 5, apron - 10]], hex('#6c4c7c'))
  poly(field, [[tower - 12, apron - 90], [tower + 13, apron - 90], [tower + 9, apron - 77], [tower - 8, apron - 77]], hex('#4d3a68'))
  rect(field, tower - 10, apron - 88, 21, 5, hex('#ffe0a0'))
  for (let x = tower - 6; x < tower + 10; x += 5) rect(field, x, apron - 88, 1, 5, hex('#4d3a68'))
  rect(field, tower - 11, apron - 93, 23, 3, hex('#4d3a68'))
  rect(field, tower, apron - 103, 1, 10, hex('#4d3a68'))
  const planeX = cx - 22
  paintAirliner(field, planeX, apron + 9)

  // ── The hall ──
  const hall = createPixels(w, h)
  gradient(hall, 0, top, ['#141a33', '#1f2745'], 5)
  rect(hall, 0, top - 4, w, 4, STEEL_LIGHT)
  rect(hall, 0, top - 1, w, 2, STEEL)
  for (let x = (cx % 74) - 74; x < w + 74; x += 74) {
    // Slanted columns hold the glass
    poly(hall, [[x - 2, top], [x + 3, top], [x + 3, floor], [x - 2, floor]], STEEL)
    rect(hall, x + 2, top, 1, floor - top, STEEL_LIGHT)
    line(hall, x, top + 2, x + 22, top - 14, 3, STEEL)
    line(hall, x, top + 2, x - 22, top - 14, 3, STEEL)
  }
  for (let y = floor - 46; y > top + 20; y -= 72) rect(hall, 0, y, w, 1, STEEL)
  rect(hall, 0, floor - 5, w, 5, STEEL)
  rect(hall, 0, floor - 5, w, 1, STEEL_LIGHT)

  const ground = createPixels(w, h)
  const tones = ['#6a5580', '#4f436f', '#39345a', '#272645', '#1a1a33'].map(hex)
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) ground.data[y * w + x] = tones[clamp(Math.floor(k * 4.6 + dither(x, y)), 0, 4)]!
  }
  // The sunset comes in through the glass, cut by the columns
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) {
      const at = (((x - (cx % 74) - (y - floor) * 0.9) % 74) + 74) % 74
      if (at > 7 && at < 68 && (1 - k) * 0.75 > dither(x, y)) tint(ground, x, y, hex('#ffab7c'), 0.4)
    }
  }

  // Departures, hanging from the ceiling
  const boardX = cx + Math.round(Math.min(w * 0.5 - 98, 74))
  const boardY = Math.max(top + 12, floor - 168)
  const signs = createPixels(w, h)
  for (const dx of [14, 76]) rect(signs, boardX + dx, 0, 2, boardY, STEEL)
  paintBoard(signs, boardX, boardY)
  const gateX = cx - Math.round(Math.min(w * 0.5 - 12, 150))
  rect(signs, gateX + 8, 0, 2, boardY, STEEL)
  rect(signs, gateX + 42, 0, 2, boardY, STEEL)
  rect(signs, gateX, boardY, 52, 19, AMBER)
  poly(signs, [[gateX + 5, boardY + 9], [gateX + 11, boardY + 4], [gateX + 11, boardY + 7], [gateX + 17, boardY + 7], [gateX + 17, boardY + 12], [gateX + 11, boardY + 12], [gateX + 11, boardY + 15]], STEEL)
  // B12
  for (const [dx, rows] of [[22, ['###.', '#..#', '###.', '#..#', '#..#', '###.']], [30, ['.#', '##', '.#', '.#', '.#', '.#']], [36, ['###.', '...#', '..#.', '.#..', '#...', '####']]] as const) {
    rows.forEach((row, dy) => [...row].forEach((c, i) => c === '#' && rect(signs, gateX + dx + i * 1.6, boardY + 4 + dy * 1.8, 2, 2, STEEL)))
  }

  // ── A row of seats ──
  const seatY = floor + 16
  const person = cx - Math.round(Math.min(w * 0.16, 64))
  const seats = createPixels(w, h)
  const row = [-2, -1, 0, 1, 2, 3].map((i) => person + 2 + i * 33)
  rect(seats, row[0]! - 10, seatY - 14, row[5]! - row[0]! + 22, 3, STEEL)
  for (const [i, x] of row.entries()) {
    const color = hex('#39426f')
    poly(seats, [[x - 15, seatY - 50], [x - 10, seatY - 50], [x - 6, seatY - 19], [x - 11, seatY - 17]], mix(color, AMBER, 0.14))
    poly(seats, [[x - 11, seatY - 20], [x + 15, seatY - 22], [x + 16, seatY - 17], [x - 10, seatY - 15]], color)
    rect(seats, x - 10, seatY - 20, 25, 1, mix(color, AMBER, 0.45))
    line(seats, x - 15, seatY - 50, x - 11, seatY - 20, 1, mix(color, AMBER, 0.6))
    if (i % 2 === 0) {
      line(seats, x, seatY - 12, x - 7, seatY, 2, STEEL)
      line(seats, x, seatY - 12, x + 9, seatY, 2, STEEL)
    }
  }
  // Coffee and backpack on the next seat
  const next = row[3]!
  rect(seats, next - 3, seatY - 38, 15, 17, hex('#d9a441'))
  rect(seats, next - 2, seatY - 40, 13, 3, hex('#d9a441'))
  rect(seats, next - 1, seatY - 30, 11, 7, hex('#b07f30'))
  rect(seats, next - 3, seatY - 38, 2, 17, hex('#f3cb72'))
  rect(seats, next + 2, seatY - 43, 4, 3, hex('#b07f30'))

  const paintSuitcase = (out: Pixels, x: number, y: number, color: Color) => {
    paintShadow(out, x + 9, y, 12)
    rect(out, x + 4, y - 42, 1, 14, hex('#c3cbd8'))
    rect(out, x + 13, y - 42, 1, 14, hex('#c3cbd8'))
    rect(out, x + 4, y - 43, 10, 2, hex('#c3cbd8'))
    rect(out, x, y - 29, 19, 27, color)
    rect(out, x, y - 29, 2, 27, mix(color, AMBER, 0.5))
    for (let dx = 5; dx < 18; dx += 4) rect(out, x + dx, y - 27, 1, 23, mix(color, STEEL, 0.4))
    for (const dx of [2, 15]) rect(out, x + dx, y - 2, 3, 3, STEEL)
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, top + 14, t * 0.9)
      paintFlash(out, lightning(t, storm) * 0.28, hex('#ffeef2'), apron)
      // One takes off every now and then
      const climb = (t * 9 + 120) % (w + 260)
      if (climb < w + 60) paintClimbing(out, climb - 30, apron - 24 - climb * 0.3, t)
      overlay(out, field)
      if (t % 2.4 < 0.3) glow(out, tower, apron - 104, 7, 7, hex('#ff5a4a'), 0.9)
      if ((t + 1) % 1.9 < 0.2) glow(out, planeX + 74, apron - 31, 7, 6, hex('#ff5a4a'), 0.9)
      // Baggage train
      const cart = w + 40 - ((t * 11) % (w + 120))
      for (let i = 0; i < 4; i++) {
        const x = Math.round(cart + i * 19)
        rect(out, x, apron + 7, 16, 2, STEEL)
        if (i === 0) {
          rect(out, x + 4, apron + 2, 10, 5, AMBER)
          rect(out, x + 9, apron - 3, 5, 5, hex('#ffe3b0'))
          if (t % 1 < 0.5) rect(out, x + 11, apron - 5, 2, 2, hex('#ff8a4a'))
        } else for (const [dx, tall, color] of [[1, 6, '#c9584c'], [6, 4, '#3f8f92'], [11, 7, '#39406b']] as const) rect(out, x + dx, apron + 7 - tall, 4, tall, hex(color))
        rect(out, x + 2, apron + 9, 3, 2, hex('#171a30'))
        rect(out, x + 11, apron + 9, 3, 2, hex('#171a30'))
      }
      paintRain(out, t, weather, hex('#ffe9e0'), floor)
      overlay(out, hall)
      overlay(out, ground)

      for (const [speed, tall, offset] of [[9, 54, 40], [-7, 50, 250], [-10, 57, 420]] as const) {
        const span = w + 120
        const x = (((t * speed + offset) % span) + span) % span - 60
        const way = speed > 0 ? 1 : -1
        paintShadow(out, x, floor + 5, 9, 0.25)
        paintPasserby(out, Math.round(x), floor + 5, tall, hex('#2b2950'), way, t)
        rect(out, x - way * 15 - 4, floor - 10, 8, 13, hex('#232145'))
        line(out, x - way * 5, floor - 20, x - way * 13, floor - 10, 1, hex('#232145'))
      }

      overlay(out, signs)
      // Every few seconds one row of the board flips over
      for (let i = 0; i < DIGITS; i++) {
        const y = boardY + 11 + i * 7
        const turn = Math.floor((t + i * 7) / 35)
        const flip = (t + i * 7) % 35 < 0.7
        for (const [dx, length] of [[4, 11], [20, 26 + ((i * 5 + turn * 3) % 4) * 4], [64, 6], [74, 13]] as const) {
          const late = dx === 74 && (i + turn) % 4 === 1
          for (let k = 0; k < length; k++) if (k % 4 !== 3) rect(out, boardX + dx + k, y, 1, flip ? 1 : 3, dx < 64 ? hex('#e9d9c0') : late ? hex('#ff7a5a') : dx === 64 ? AMBER : hex('#7fd6a8'))
        }
      }
      glow(out, boardX + 46, boardY + 24, 70, 44, AMBER, 0.14)

      for (const x of row) paintShadow(out, x, seatY + 1, 17, 0.3)
      overlay(out, seats)
      const typing = Math.sin(t * 0.5) > -0.55
      const press = typing ? Math.round(Math.sin(t * 9)) : 0
      paintSide(out, person, seatY, WORKER, {
        seated: true,
        nod: Math.sin(t * 2.2) > 0.6 ? 1 : 0,
        hand: [18, 17 + (press > 0 ? 1 : 0)],
        farHand: [20, 17 + (press < 0 ? 1 : 0)],
      })
      // Laptop on their knees
      const lap = facingPen(out, person, seatY, 1)
      lap.line(11, -28, 28, -28, 2, hex('#aeb6c2'))
      lap.line(28, -29, 35, -46, 2, hex('#d3d9e1'))
      lap.line(27, -30, 33, -45, 1, hex('#dff3ff'))
      glow(out, person + 20, seatY - 42, 22, 20, hex('#bfe4ff'), 0.3)
      paintSuitcase(out, person - 30, seatY + 5, hex('#c9584c'))
    },
  }
}
