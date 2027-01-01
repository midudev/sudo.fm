/** Observatorio: the dome is open and the sky turns slowly over the telescope. */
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
  mix,
  noise,
  overlay,
  rect,
  scroll,
  tint,
  type Color,
  type SceneFactory,
} from './pixels.ts'
import { facingPen, paintShadow, paintSide, type Figure } from './figures.ts'
import { galaxy, paintSteam } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#080b1c')
const STEEL = hex('#1c2547')
const STEEL_LIGHT = hex('#4a5c92')
const TUBE = hex('#c9d3ea')
const TUBE_LIGHT = hex('#f4f7ff')
const TUBE_DARK = hex('#6e7ba8')
const BRASS = hex('#d9a658')
const RED = hex('#ff5b4a')
const WOOD = hex('#5a3444')
const WOOD_LIGHT = hex('#9a5a58')

const NIGHT = ['#070a22', '#0f1740', '#1d2a66', '#35468c']

const ASTRONOMER: Figure = {
  skin: hex('#dba07a'),
  hair: hex('#54303a'),
  top: hex('#7c4a6c'),
  trousers: hex('#2c3560'),
  shoes: hex('#c9b8a8'),
  style: 'long',
  glasses: true,
}

export const createObservatory: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.77)
  const cx = Math.round(w / 2)
  const spring = floor - 62
  const rng = createRng(23)

  // ── The night, on a strip that turns ──
  const turning = createPixels(Math.max(w * 2, 900), spring + 20)
  gradient(turning, 0, floor, NIGHT, 14)
  galaxy(turning, turning.h, 71, hex('#8b7fd0'), hex('#fff2e2'))
  for (let i = 0; i < (turning.w * turning.h) / 190; i++) {
    const x = Math.floor(rng() * turning.w)
    const y = Math.floor(rng() * turning.h)
    const color = [hex('#cfdcff'), hex('#ffffff'), hex('#ffd9b0'), hex('#8fa6e8')][Math.floor(rng() * 4)]!
    rect(turning, x, y, 1, 1, color)
    if (rng() < 0.05) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) rect(turning, x + dx, y + dy, 1, 1, mix(color, hex('#35468c'), 0.55))
    }
  }

  // ── The dome ──
  // The shutter opens between these two columns, seen from inside
  const slitLeft = (y: number) => cx - 2 + (spring - y) * 0.06
  const slitRight = (y: number) => cx + 92 + (spring - y) * 0.02
  const dome = createPixels(w, h)
  const radius = Math.max(w * 0.56, 190)
  const tones = ['#0b1027', '#10173a', '#17214d', '#202d63'].map(hex)
  for (let y = 0; y < floor; y++) {
    const up = clamp((spring - y) / (spring + 40))
    // Meridians come together at the top of the dome
    const spread = Math.sqrt(Math.max(0.02, 1 - up * up * 0.94))
    for (let x = 0; x < w; x++) {
      const inSlit = y < spring - 8 && x > slitLeft(y) && x < slitRight(y)
      if (inSlit) continue
      const u = (x - cx - 45) / (radius * spread)
      const light = clamp(1 - Math.abs(x - cx - 45) / (radius * 0.95)) * 2.6 * (0.45 + (y / floor) * 0.55)
      let color = tones[clamp(Math.floor(light + dither(x, y)), 0, 3)]!
      if (y < spring - 8) {
        const meridian = ((u * 7) % 1 + 1) % 1
        if (meridian < 0.035 / spread) color = STEEL_LIGHT
        else if (meridian < 0.09 / spread) color = INK
        const ring = (up * 5.2) % 1
        if (ring < 5.2 / spring && up > 0.05) color = mix(color, STEEL_LIGHT, 0.45)
      }
      dome.data[y * w + x] = color
    }
  }
  // Rails on both sides of the opening
  for (let y = 0; y < spring - 8; y++) {
    for (const [x, side] of [[slitLeft(y), -1], [slitRight(y), 1]] as const) {
      rect(dome, x - (side === -1 ? 4 : 0), y, 5, 1, STEEL)
      rect(dome, side === -1 ? x : x + 1, y, 1, 1, hex('#7f92cc'))
      if (y % 14 < 2) rect(dome, x - (side === -1 ? 4 : 0), y, 5, 1, STEEL_LIGHT)
    }
  }
  // The ring the dome turns on
  rect(dome, 0, spring - 9, w, 11, STEEL)
  rect(dome, 0, spring - 9, w, 1, hex('#7f92cc'))
  rect(dome, 0, spring + 1, w, 2, INK)
  for (let x = cx % 20; x < w; x += 20) {
    disc(dome, x, spring - 4, 2, INK)
    rect(dome, x - 1, spring - 5, 1, 1, STEEL_LIGHT)
  }
  // Wainscot
  for (let y = spring + 3; y < floor; y++) for (let x = 0; x < w; x++) if (x % 24 === (cx % 24)) dome.data[y * w + x] = INK
  rect(dome, 0, floor - 5, w, 5, STEEL)
  rect(dome, 0, floor - 5, w, 1, STEEL_LIGHT)

  // Floor: round boards under the pier
  const ground = createPixels(w, h)
  const boards = ['#26305c', '#1b2347', '#131935', '#0c1024', '#070917'].map(hex)
  for (let y = floor; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot((x - cx - 26) / 2.6, y - floor - 12)
      const k = ((y - floor) / (h - floor)) * 4.2 + (Math.floor(d / 9) % 2) * 0.35 + (noise(x / 30, Math.floor(d / 9), 6) - 0.5) * 0.5
      ground.data[y * w + x] = boards[clamp(Math.floor(k + dither(x, y)), 0, 4)]!
    }
  }
  // Starlight falls through the opening
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = Math.round(cx + 4 - k * 40); x < cx + 96 - k * 16; x++) if ((1 - k * 1.2) * 0.7 > dither(x, y)) tint(ground, x, y, hex('#7f9af0'), 0.26)
  }

  // ── Shelves with the plates of every night ──
  const room = createPixels(w, h)
  const shelf = cx - Math.round(Math.min(w * 0.5 - 4, 196))
  rect(room, shelf, spring + 8, 56, floor - spring - 8, WOOD)
  rect(room, shelf + 2, spring + 10, 52, floor - spring - 12, hex('#1b1530'))
  for (let row = 0; row < 3; row++) {
    const base = spring + 25 + row * 16
    for (let x = shelf + 3; x < shelf + 50; ) {
      const bw = 2 + Math.floor(rng() * 4)
      const bh = 8 + Math.floor(rng() * 5)
      if (rng() < 0.88) {
        rect(room, x, base - bh, bw, bh, mix([hex('#8a4a5c'), hex('#4f6aa8'), hex('#b98a5a'), hex('#4d7f8a')][Math.floor(rng() * 4)]!, INK, 0.36))
      }
      x += bw + 1
    }
    rect(room, shelf + 2, base, 52, 2, WOOD)
    rect(room, shelf + 2, base, 52, 1, WOOD_LIGHT)
  }
  // A small globe on top
  rect(room, shelf + 11, spring + 5, 9, 3, BRASS)
  rect(room, shelf + 15, spring + 1, 1, 4, BRASS)
  disc(room, shelf + 15, spring - 6, 7, hex('#3f6ab0'))
  for (const [dx, dy, r] of [[-2, -2, 2], [2, 1, 2], [3, -4, 1]] as const) disc(room, shelf + 15 + dx, spring - 6 + dy, r, hex('#6fae86'))
  line(room, shelf + 8, spring - 2, shelf + 15, spring + 2, 1, BRASS)

  // ── Desk with the red lamp ──
  const deskX = cx + Math.round(Math.min(w * 0.5 - 52, 128))
  const desk = floor - 16
  const chart = { x: w < 300 ? w : deskX - 82, y: spring + 11 }
  rect(room, chart.x, chart.y, 44, 30, hex('#223268'))
  rect(room, chart.x, chart.y, 44, 1, STEEL_LIGHT)
  const points = [[6, 20], [13, 15], [19, 17], [25, 10], [33, 8], [37, 15], [28, 20]] as const
  points.forEach(([dx, dy], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!
    if (i < 6) line(room, chart.x + dx, chart.y + dy, chart.x + nx, chart.y + ny, 1, hex('#5f76bb'))
  })
  for (const [dx, dy] of points) rect(room, chart.x + dx, chart.y + dy, 2, 2, hex('#fff2d8'))
  rect(room, deskX - 30, desk, 74, 3, WOOD_LIGHT)
  rect(room, deskX - 30, desk + 3, 74, 3, WOOD)
  for (const dx of [-27, 38]) rect(room, deskX + dx, desk + 6, 3, floor + 8 - desk - 6, WOOD)
  rect(room, deskX + 14, desk + 6, 24, 16, mix(WOOD, INK, 0.3))
  rect(room, deskX + 24, desk + 12, 5, 1, BRASS)
  // Screen with the last picture of a galaxy
  rect(room, deskX - 2, desk - 25, 32, 21, INK)
  rect(room, deskX - 2, desk - 25, 32, 1, STEEL_LIGHT)
  rect(room, deskX + 11, desk - 4, 6, 4, INK)
  rect(room, deskX, desk - 23, 28, 17, hex('#10163a'))
  for (let y = 0; y < 17; y++) {
    for (let x = 0; x < 28; x++) {
      const dx = x - 14
      const dy = (y - 8) * 1.9 + dx * 0.35
      const d = Math.hypot(dx, dy)
      const arm = Math.cos(Math.atan2(dy, dx) * 2 + d * 0.55)
      const level = clamp(1.15 - d / 13) * (0.6 + arm * 0.5)
      if (level > dither(x, y)) rect(room, deskX + x, desk - 23 + y, 1, 1, d < 3 ? hex('#fff0d8') : d < 7 ? hex('#f0a8c0') : hex('#8f8af0'))
    }
  }
  // Lamp, mug and the notebook
  rect(room, deskX - 27, desk - 2, 10, 2, INK)
  line(room, deskX - 22, desk - 2, deskX - 25, desk - 20, 1, STEEL_LIGHT)
  poly(room, [[deskX - 29, desk - 24], [deskX - 22, desk - 24], [deskX - 17, desk - 17], [deskX - 31, desk - 17]], hex('#8f2f38'))
  rect(room, deskX - 29, desk - 17, 11, 2, RED)
  rect(room, deskX + 34, desk - 6, 6, 6, hex('#d8cbe0'))
  rect(room, deskX + 40, desk - 5, 1, 3, hex('#d8cbe0'))
  poly(room, [[deskX - 17, desk - 1], [deskX - 15, desk - 3], [deskX - 4, desk - 3], [deskX - 5, desk - 1]], hex('#f0b8a0'))

  // ── The telescope ──
  const eyeX = cx - Math.round(Math.min(w * 0.14, 42))
  const eyeY = floor + 8 - 77
  const scope = createPixels(w, h)
  const reach = Math.min(124, eyeY + 18)
  const angle = -0.86
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const at = (along: number, across: number) => [eyeX + 10 + ux * along - uy * across, eyeY - 6 + uy * along + ux * across] as const
  const block = (from: number, to: number, a: number, b: number, color: Color) => poly(scope, [at(from, a), at(to, a), at(to, b), at(from, b)], color)
  // Pier and fork
  const [mx, my] = at(52, 6)
  poly(scope, [[mx - 9, my + 14], [mx + 10, my + 14], [mx + 15, floor + 12], [mx - 14, floor + 12]], STEEL)
  poly(scope, [[mx - 9, my + 14], [mx - 6, my + 14], [mx - 10, floor + 12], [mx - 14, floor + 12]], STEEL_LIGHT)
  rect(scope, mx - 22, floor + 8, 45, 6, STEEL)
  rect(scope, mx - 22, floor + 8, 45, 1, STEEL_LIGHT)
  for (const dx of [-18, 16]) rect(scope, mx + dx, floor + 6, 3, 2, STEEL_LIGHT)
  // Counterweight
  line(scope, mx, my + 6, mx + 27, my + 26, 3, STEEL_LIGHT)
  ellipse(scope, mx + 27, my + 26, 8, 8, INK)
  ellipse(scope, mx + 26, my + 25, 7, 7, STEEL)
  ellipse(scope, mx + 24, my + 23, 2, 2, STEEL_LIGHT)
  // Tube: eyepiece, body, dew cap
  block(-10, 2, -3, 3, INK)
  block(-10, -7, -4, 4, BRASS)
  block(2, 12, -6, 6, TUBE_DARK)
  block(12, reach - 20, -9, 9, TUBE)
  block(12, reach - 20, -9, -5, TUBE_LIGHT)
  block(12, reach - 20, 4, 9, TUBE_DARK)
  block(reach - 22, reach, -12, 12, TUBE)
  block(reach - 22, reach, -12, -7, TUBE_LIGHT)
  block(reach - 22, reach, 6, 12, TUBE_DARK)
  block(reach - 2, reach + 1, -12, 12, BRASS)
  for (const k of [14, 34, 66, reach - 24]) {
    block(k, k + 3, -10, 10, BRASS)
    block(k, k + 3, 4, 10, hex('#9a6a40'))
  }
  // Finder on top, focus wheel
  block(18, 50, -17, -12, TUBE_DARK)
  block(18, 50, -17, -15, TUBE_LIGHT)
  block(26, 28, -12, -9, INK)
  block(42, 44, -12, -9, INK)
  const [fx, fy] = at(7, 8)
  disc(scope, fx, fy, 3, BRASS)
  disc(scope, fx, fy, 1, hex('#8a5a38'))
  // The fork holds it from the side
  disc(scope, mx, my + 2, 10, INK)
  disc(scope, mx, my + 2, 9, STEEL)
  disc(scope, mx, my + 2, 5, STEEL_LIGHT)
  disc(scope, mx, my + 2, 2, BRASS)

  const person = eyeX - 6
  const redLight = bakeGlow(w, h, deskX - 22, desk - 8, 84, 62)
  const spill = bakeGlow(w, h, deskX - 10, floor + 10, 92, 30, floor)

  return {
    paint(out, t) {
      scroll(out, turning, 0, t * 0.45)
      // A shooting star, once in a while
      const shoot = t % 37
      if (shoot < 0.9) {
        const k = shoot / 0.9
        for (let i = 0; i < 16; i++) tint(out, cx + 24 + k * 52 - i * 1.3, spring * 0.24 + k * 20 - i * 0.5, hex('#ffffff'), (1 - i / 16) * (1 - k) * 0.9)
      }
      overlay(out, dome)
      overlay(out, ground)
      overlay(out, room)
      paintSteam(out, deskX + 35, desk - 8, t, hex('#e8c8d8'), 10)
      const breathe = 0.5 + Math.sin(t * 0.7) * 0.03
      redLight(out, RED, breathe)
      spill(out, RED, 0.3)

      paintShadow(out, mx, floor + 14, 30, 0.45)
      overlay(out, scope)
      // Blinking electronics on the pier
      rect(out, mx - 3, my + 34, 8, 11, INK)
      rect(out, mx - 1, my + 36, 2, 1, hex('#ff6a5a'))
      if (t % 3 < 1.5) rect(out, mx + 2, my + 36, 1, 1, hex('#8fe0b0'))
      for (let i = 0; i < 3; i++) rect(out, mx - 1, my + 39 + i * 2, 4, 1, hex('#3f5596'))

      // At the eyepiece; the hand turns the focus wheel
      const turn = Math.sin(t * 0.9)
      paintShadow(out, person, floor + 8, 13)
      paintSide(out, person, floor + 8, ASTRONOMER, { hand: [20, -4 + turn * 1.4], farHand: [13, 21], eyes: 'open', nod: Math.sin(t * 0.3) > 0.9 ? 1 : 0 })
      const pen = facingPen(out, person, floor + 8, 1)
      pen.rect(11, -42, 2, 9, hex('#e9d9c0'))
      pen.rect(12, -43, 7, 10, hex('#f6ead6'))
      for (let i = 0; i < 3; i++) pen.rect(13, -41 + i * 3, 5, 1, hex('#b09aa0'))
      glow(out, cx + 44, Math.round(spring * 0.4), 90, 90, hex('#8fa6ff'), 0.12)
    },
  }
}
