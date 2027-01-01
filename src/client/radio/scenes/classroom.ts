/** Aula: everybody went home, the curtains keep moving and somebody stays to finish the chapter. */
import {
  clamp,
  createClouds,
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
  scroll,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { facingPen, paintShadow, paintSide, type Figure } from './figures.ts'
import { paintBoards } from './rooms.ts'
import { line, poly } from './shapes.ts'

const INK = hex('#2a1a22')
const WOOD = hex('#b9783f')
const WOOD_LIGHT = hex('#eeb36a')
const WOOD_DARK = hex('#7a4630')
const STEEL = hex('#6b6470')
const STEEL_LIGHT = hex('#b8a9a0')
const CHALK = hex('#eef2e2')
const BOARD = hex('#2f6150')
const CLOTH = hex('#fbe6bd')
const CLOTH_SHADE = hex('#e0b27c')
const SUN = hex('#ffd68a')

const STUDENT: Figure = {
  skin: hex('#f0bb94'),
  hair: hex('#3a2230'),
  top: hex('#f0e6d8'),
  trousers: hex('#3c4a70'),
  shoes: hex('#f6efe4'),
  style: 'long',
  headphones: true,
}

/** A school desk with its chair, both looking at the board. `y` is the floor. */
const paintPlace = (p: Pixels, x: number, y: number, dark: number, tucked: boolean) => {
  const tone = (color: Color) => mix(color, INK, dark)
  const c = tucked ? x + 8 : x
  // Chair
  line(p, c - 9, y - 20, c - 11, y, 2, tone(STEEL))
  line(p, c + 7, y - 19, c + 8, y, 2, tone(STEEL))
  line(p, c - 9, y - 20, c - 12, y - 46, 2, tone(STEEL))
  rect(p, c - 10, y - 9, 18, 1, tone(STEEL))
  poly(p, [[c - 14, y - 47], [c - 10, y - 47], [c - 9, y - 34], [c - 12, y - 34]], tone(WOOD_LIGHT))
  rect(p, c - 11, y - 21, 20, 3, tone(WOOD))
  rect(p, c - 11, y - 21, 20, 1, tone(WOOD_LIGHT))
  // Desk
  rect(p, x + 15, y - 30, 2, 29, tone(STEEL))
  rect(p, x + 36, y - 30, 2, 29, tone(STEEL))
  rect(p, x + 36, y - 30, 1, 29, tone(STEEL_LIGHT))
  rect(p, x + 12, y - 1, 30, 2, tone(STEEL))
  rect(p, x + 14, y - 27, 25, 5, tone(hex('#8a7f86')))
  rect(p, x + 14, y - 23, 25, 1, tone(STEEL))
  rect(p, x + 11, y - 31, 31, 3, tone(WOOD))
  rect(p, x + 11, y - 31, 31, 1, tone(WOOD_LIGHT))
}

export const createClassroom: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.75)
  const cx = Math.round(w / 2)
  const spread = clamp((w - 234) / 190)
  const split = cx + Math.round(8 + spread * 36)
  const top = Math.round(Math.max(22, Math.min(floor - 142, h * 0.14)))
  const sill = floor - 40
  const pane = 54
  const rng = createRng(19)

  // ── Five o'clock outside ──
  const sky = createPixels(w, h)
  gradient(sky, top - 6, sill, ['#e08a6a', '#f2a86a', '#fbc97c', '#ffe6a8'], 16)
  const sunX = split - Math.round(70 + spread * 50)
  const sunY = sill - 46
  glow(sky, sunX, sunY, 110, 76, hex('#fff6cf'), 0.8)
  disc(sky, sunX, sunY, 12, hex('#fffbe6'))
  const clouds = createClouds(w, 54, 37, 0.4, (y, density) => (density > 0.06 ? hex('#fff0c9') : mix(hex('#e8946c'), hex('#ffd596'), y / 54)))
  const land = createPixels(w, h)
  terrain(land, (x) => sill - 24 - noise(x / 46, 0, 5) * 22, sill, hex('#d98f6c'))
  terrain(land, (x) => sill - 15 - noise(x / 26, 0, 9) * 12, sill, hex('#b5705c'))
  // Houses, poles and the cables between them
  for (let x = -5; x < split; x += 15 + Math.floor(rng() * 12)) {
    const bw = 12 + Math.floor(rng() * 9)
    const bh = 9 + Math.floor(rng() * 9)
    rect(land, x, sill - bh, bw, bh, hex('#94584f'))
    poly(land, [[x - 2, sill - bh], [x + bw / 2, sill - bh - 6], [x + bw + 2, sill - bh]], hex('#7a4548'))
    if (rng() < 0.6) rect(land, x + 3, sill - bh + 3, 3, 2, hex('#ffe3a0'))
  }
  const poles = [split - 34, split - 108, split - 186, split - 262]
  for (const [i, x] of poles.entries()) {
    rect(land, x, sill - 62, 2, 62, hex('#6b3f44'))
    rect(land, x - 6, sill - 58, 14, 1, hex('#6b3f44'))
    rect(land, x - 4, sill - 52, 10, 1, hex('#6b3f44'))
    const next = poles[i + 1] ?? x - 78
    for (const [dy, sag] of [[-58, 7], [-52, 9]] as const) {
      for (let px = next; px < x; px++) {
        const k = ((px - next) / (x - next)) * 2 - 1
        rect(land, px, sill + dy + (1 - k * k) * sag, 1, 1, hex('#6b3f44'))
      }
    }
  }

  // ── The classroom ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#8f5f4c', '#c98f60', '#e0ae76', '#d9a06a'], 14)
  // Panelling under the windows and the board
  rect(room, 0, sill + 6, w, floor - sill - 6, WOOD)
  for (let x = (split % 13) - 13; x < w; x += 13) rect(room, x, sill + 6, 1, floor - sill - 6, WOOD_DARK)
  rect(room, 0, sill + 6, w, 2, WOOD_DARK)
  rect(room, 0, floor - 5, w, 5, WOOD_DARK)
  rect(room, 0, floor - 5, w, 1, WOOD_LIGHT)
  // Windows, all the way to the left
  rect(room, 0, top - 4, split, sill - top + 9, hex('#9a6a50'))
  rect(room, 0, top, split - 4, sill - top, 0)
  for (let x = split - 4; x > -pane; x -= pane) {
    rect(room, x - 4, top - 2, 5, sill - top + 4, hex('#9a6a50'))
    rect(room, x - 4, top - 2, 1, sill - top + 4, hex('#d9a878'))
    rect(room, x - pane / 2 - 2, top, 2, sill - top, hex('#a87a5c'))
    rect(room, x - pane / 2 + 2, sill - 26, 1, 5, STEEL_LIGHT)
  }
  for (let y = top + 30; y < sill - 60; y += 84) {
    rect(room, 0, y, split - 4, 3, hex('#9a6a50'))
    rect(room, 0, y, split - 4, 1, hex('#d9a878'))
  }
  rect(room, 0, sill, split + 4, 4, WOOD_LIGHT)
  rect(room, 0, sill + 3, split + 4, 2, WOOD_DARK)
  rect(room, 0, top - 9, split + 3, 2, INK)

  // ── The board ──
  const bx = split + 12
  const by = Math.max(top + 16, sill - 86)
  const bw = Math.min(190, Math.max(96, w - bx + 20))
  const bh = sill - by - 4
  rect(room, bx - 3, by - 3, bw + 6, bh + 6, WOOD_DARK)
  rect(room, bx - 3, by - 3, bw + 6, 1, WOOD_LIGHT)
  for (let y = by; y < by + bh; y++) {
    for (let x = bx; x < Math.min(w, bx + bw); x++) {
      const dust = noise((x + y * 1.4) / 30, (y - x * 0.3) / 9, 15)
      room.data[y * w + x] = dust > 0.66 && dust - 0.5 > dither(x, y) * 0.6 ? hex('#4a7a66') : BOARD
    }
  }
  rect(room, bx - 3, by + bh + 2, bw + 6, 3, WOOD)
  rect(room, bx - 3, by + bh + 2, bw + 6, 1, WOOD_LIGHT)
  for (const [dx, color] of [[10, '#ffffff'], [17, '#f2a0a0'], [24, '#f7e08a']] as const) rect(room, bx + dx, by + bh + 1, 5, 1, hex(color))
  rect(room, bx + 48, by + bh - 1, 11, 3, hex('#5a6fa0'))
  const pink = hex('#f5b0a8')
  const yellow = hex('#f7e08a')
  // A rocket, the sea of stars around it and a curve from the last lesson
  const draw = (points: readonly (readonly [number, number])[], color: Color, closed = false) => {
    points.forEach(([x0, y0], i) => {
      const next = points[i + 1] ?? (closed ? points[0] : undefined)
      if (next) line(room, bx + x0, by + y0, bx + next[0], by + next[1], 1, color)
    })
  }
  draw([[20, 42], [20, 26], [25, 14], [30, 26], [30, 42]], CHALK, true)
  draw([[20, 32], [13, 44], [20, 42]], CHALK)
  draw([[30, 32], [37, 44], [30, 42]], CHALK)
  for (let a = 0; a < 6.3; a += 0.4) rect(room, bx + 25 + Math.cos(a) * 2.6, by + 27 + Math.sin(a) * 2.6, 1, 1, yellow)
  draw([[22, 45], [25, 54], [28, 45]], pink)
  for (const [dx, dy] of [[8, 12], [40, 10], [43, 28], [9, 31], [14, 56], [37, 55]] as const) {
    rect(room, bx + dx - 1, by + dy, 3, 1, yellow)
    rect(room, bx + dx, by + dy - 1, 1, 3, yellow)
  }
  draw([[56, 12], [56, 50], [94, 50]], CHALK)
  for (let i = 0; i < 34; i++) rect(room, bx + 58 + i, by + 47 - ((i - 17) ** 2 / 289) * -30 - 32, 1, 1, pink)
  for (let i = 0; i < 4; i++) for (let k = 0; k < [20, 14, 24, 17][i]!; k++) if (noise(k * 0.9, i * 7, 3) > 0.34) rect(room, bx + 104 + k * 1.6, by + 12 + i * 9 + Math.round(noise(k, i, 8) * 3), 1, 2, CHALK)
  draw([[104, 50], [140, 50]], yellow)
  // Clock and loudspeaker over it
  const clockX = bx + 40
  const clockY = Math.max(13, by - 15)
  disc(room, clockX, clockY, 8, INK)
  disc(room, clockX, clockY, 7, hex('#fff6e0'))
  for (let i = 0; i < 4; i++) rect(room, clockX + Math.round(Math.sin((i * Math.PI) / 2) * 6), clockY - Math.round(Math.cos((i * Math.PI) / 2) * 6), 1, 1, INK)
  line(room, clockX, clockY, clockX + 2, clockY + 3, 1, INK)
  rect(room, bx + 62, clockY - 6, 19, 12, hex('#a8795a'))
  rect(room, bx + 62, clockY - 6, 19, 1, WOOD_LIGHT)
  for (let i = 0; i < 4; i++) rect(room, bx + 65, clockY - 3 + i * 2, 13, 1, WOOD_DARK)

  // Floor, and the light that gets in
  paintBoards(room, floor, ['#c98250', '#a5623f', '#7a4534', '#4f2c2a', '#2f1b20', '#1d1218'], 3)
  const shine = createPixels(w, h)
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let x = 0; x < w; x++) {
      const at = ((((split - 4 - x + (y - floor) * 1.35) % pane) + pane) % pane)
      const inside = x < split + (y - floor) * 1.35 && x > (y - floor) * 1.35 - w * 0.4
      if (inside && at > 6 && Math.abs(at - pane / 2) > 1.5 && (1 - k * 1.15) > dither(x, y)) shine.data[y * w + x] = SUN
    }
  }

  // ── Desks ──
  const seat = cx - Math.round(36 + spread * 34)
  const row = floor + 9
  const back = createPixels(w, h)
  const gap = 66
  const places = [-3, -2, -1, 0, 1].map((i) => seat + i * gap).filter((x) => x + 42 < split + 34)
  for (const x of places) paintPlace(back, x, row, x === seat ? 0 : 0.1, x !== seat)
  // Things people forgot
  const before = seat - gap
  rect(back, before + 17, row - 34, 15, 3, hex('#c9584c'))
  rect(back, before + 18, row - 37, 13, 3, hex('#4f7f8a'))
  rect(back, before + 17, row - 34, 15, 1, hex('#e88a72'))
  const bag = seat + 41
  rect(back, bag, row - 25, 3, 2, STEEL)
  poly(back, [[bag + 1, row - 22], [bag + 11, row - 22], [bag + 12, row - 6], [bag, row - 6]], hex('#4a5f92'))
  rect(back, bag, row - 14, 12, 2, hex('#38486f'))
  rect(back, bag + 1, row - 22, 2, 16, hex('#7f94c4'))
  rect(back, bag + 9, row - 11, 1, 5, hex('#f2c363'))
  rect(back, bag + 8, row - 7, 3, 3, hex('#f2c363'))

  // Teacher's desk in front of the board
  const lectern = createPixels(w, h)
  const lx = bx + Math.round(22 + spread * 26)
  rect(lectern, lx, floor - 32, 58, 42, WOOD)
  for (let x = lx + 4; x < lx + 56; x += 9) rect(lectern, x, floor - 27, 1, 35, WOOD_DARK)
  rect(lectern, lx - 3, floor - 35, 64, 4, WOOD_LIGHT)
  rect(lectern, lx - 3, floor - 31, 64, 2, WOOD_DARK)
  rect(lectern, lx, floor + 7, 58, 3, WOOD_DARK)
  // A vase, and homework to mark
  rect(lectern, lx + 8, floor - 46, 7, 11, hex('#7fa8b0'))
  rect(lectern, lx + 9, floor - 48, 5, 2, hex('#a9ccd0'))
  rect(lectern, lx + 8, floor - 45, 1, 9, hex('#d0e6e6'))
  for (const [dx, dy, color] of [[-5, -13, '#f2c363'], [0, -17, '#e9745f'], [5, -12, '#f6efe4'], [-2, -9, '#e9745f'], [3, -8, '#f2c363']] as const) {
    line(lectern, lx + 11, floor - 48, lx + 11 + dx, floor - 48 + dy, 1, hex('#5f8a4f'))
    disc(lectern, lx + 11 + dx, floor - 48 + dy, 2, hex(color))
    rect(lectern, lx + 11 + dx, floor - 48 + dy, 1, 1, hex('#fff6d0'))
  }
  for (let i = 0; i < 4; i++) rect(lectern, lx + 31 + (i % 2), floor - 37 - i * 2, 18, 2, i % 2 === 0 ? hex('#fff6e4') : hex('#dcc5a8'))

  // One more row, closer to us and out of the sun
  const front = createPixels(w, h)
  const near = floor + 40
  for (const i of [-2, -1, 1, 2]) {
    const x = cx - 14 + i * Math.round(74 + spread * 14)
    paintPlace(front, x, near, 0.5, true)
  }

  // ── Curtains: gathered at the top, loose at the bottom ──
  const curtains = [0, 1, 2, 3, 4, 5].map((i) => ({ x: split - 6 - i * pane, seed: i })).filter(({ x }) => x > -30)
  const paintCurtain = (out: Pixels, { x, seed }: { x: number; seed: number }, t: number, calm: number) => {
    const wind = (0.5 + Math.sin(t * 0.37 + seed * 1.3) * 0.5) * calm
    const bottom = sill + 3
    for (let y = top - 7; y < bottom; y++) {
      const k = (y - top + 7) / (bottom - top + 7)
      const drift = (Math.sin(t * 1.1 + seed * 0.9 - k * 2.6) * 4 + wind * 12) * k * k
      const width = 17 + k * (5 + wind * 7)
      const left = x - 8 + drift - width / 2
      for (let i = 0; i < width; i++) {
        const fold = Math.sin(i * 0.95 + Math.sin(t * 0.8 + seed + k * 3) * k * 1.3)
        const px = Math.round(left + i)
        // You can see the sun through the cloth
        tint(out, px, y, fold > 0.25 ? CLOTH : fold > -0.45 ? mix(CLOTH, CLOTH_SHADE, 0.45) : CLOTH_SHADE, 0.86)
      }
    }
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, top + 4, t * 0.9)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#fff6e6'), sill)
      overlay(out, land)
      if (weather > 0) for (let y = top; y < sill; y++) for (let x = 0; x < split; x++) tint(out, x, y, hex('#9a8a9c'), 0.5 * weather)
      // Crows on their way home
      for (let i = 0; i < 3; i++) {
        const x = ((t * 5 + i * 11 + 40) % (split + 90)) - 30
        const y = top + 44 + i * 5 + Math.sin(t * 0.7 + i) * 3
        const up = Math.sin(t * 5 + i * 2) > 0 ? -1 : 1
        rect(out, x, y, 2, 1, hex('#5a343c'))
        rect(out, x - 2, y + up, 2, 1, hex('#5a343c'))
        rect(out, x + 2, y + up, 2, 1, hex('#5a343c'))
      }
      paintRain(out, t, weather, hex('#fff2dc'), sill)
      overlay(out, room)
      const sun = 1 - weather * 0.75
      for (let i = floor * w; i < shine.data.length; i++) if (shine.data[i] !== 0) out.data[i] = mix(out.data[i]!, SUN, 0.5 * sun)
      for (const curtain of curtains) paintCurtain(out, curtain, t, 1 - weather * 0.6)
      // Light spills over the sill
      glow(out, sunX, sill - 20, 150, 90, SUN, 0.3 * sun)

      paintShadow(out, lx + 29, floor + 10, 34, 0.35)
      overlay(out, lectern)
      for (const x of places) paintShadow(out, x + 18, row + 1, 30, 0.28)
      overlay(out, back)

      // Reads, turns the page, looks up at the window from time to time
      const dream = t % 23 > 19
      const turning = (t % 11) / 0.9
      paintSide(out, seat, row, STUDENT, {
        seated: true,
        eyes: dream || t % 5.7 > 0.18 ? 'open' : 'closed',
        nod: dream ? 0 : 2,
        hand: [turning < 1 ? 22 - Math.round(turning * 6) : 17, 13],
        farHand: [22, 13],
      })
      const pen = facingPen(out, seat, row, 1)
      // A red scarf with the shirt
      pen.poly([[-4, -51], [6, -51], [6, -48], [-3, -47]], hex('#c9483f'))
      pen.poly([[5, -49], [9, -40], [5, -41]], hex('#e0685a'))
      pen.poly([[18, -32], [20, -37], [29, -35], [29, -32]], hex('#fff6e4'))
      pen.poly([[39, -32], [38, -37], [30, -35], [30, -32]], hex('#eddcc0'))
      pen.rect(18, -32, 22, 1, hex('#c9584c'))
      if (turning < 1) pen.line(29, -33, 29 + Math.cos(turning * Math.PI) * 9, -35 - Math.sin(turning * Math.PI) * 7, 1, hex('#ffffff'))

      for (const i of [-2, -1, 1, 2]) paintShadow(out, cx + 4 + i * Math.round(74 + spread * 14), near + 1, 28, 0.35)
      overlay(out, front)

      // Dust in the light
      for (let i = 0; i < 34; i++) {
        const x = ((i * 47.3 + Math.sin(t * 0.13 + i) * 14 + t * 1.1) % (split + 60)) - 10
        const y = top + 40 + ((i * 29.7 - t * 0.8 + 900) % (floor - top))
        tint(out, x, y, hex('#fff6d8'), (0.25 + Math.sin(t * 0.5 + i * 1.9) * 0.2) * sun)
      }
    },
  }
}
