/** Torre del mago: something is brewing at the top of the tower, and the owl does not approve. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  createStars,
  disc,
  dither,
  dot,
  glow,
  gradient,
  hex,
  mix,
  noise,
  overlay,
  paintStars,
  rect,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintShadow } from './figures.ts'
import { FIRELIGHT, fireLevel, paintFire } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#120c22')
const WOOD = hex('#5f3a4a')
const WOOD_LIGHT = hex('#9a6460')
const WOOD_DARK = hex('#38223a')
const BREW = hex('#7df08a')
const BREW_LIGHT = hex('#dcffb0')
const BREW_DARK = hex('#2f9a6e')
const CANDLE = hex('#ffcf87')
const GOLD = hex('#e8b85a')
const ROBE = hex('#5a3f9c')
const ROBE_LIGHT = hex('#8468c8')
const ROBE_DARK = hex('#3a2870')
const BEARD = hex('#eae6f2')
const BEARD_DARK = hex('#b3a9cf')
const SKIN = hex('#e2a888')
const PAPER = hex('#f2e2c0')

/** Rough blocks of stone, lit from the middle of the room. */
const paintStones = (p: Pixels, bottom: number, cx: number, lightY: number) => {
  const tones = ['#171028', '#20173a', '#2c204c', '#3b2c60', '#4b3a74'].map(hex)
  for (let y = 0; y < bottom; y++) {
    const row = Math.floor(y / 13)
    for (let x = 0; x < p.w; x++) {
      // The wall is round: stones get narrower towards the edges
      const u = Math.asin(clamp((x - cx) / (Math.max(p.w, 420) * 0.56), -1, 1)) * 150
      const at = u / 24 + (row % 2) * 0.5 + 100
      const col = Math.floor(at)
      const edge = y % 13 === 0 || at - col < 0.045
      const light = clamp(1.05 - Math.hypot((x - cx) / (Math.max(p.w, 360) * 0.56), (y - lightY) / 190)) * 3.6
      const level = light + (noise(col * 5.3, row * 3.7, 7) - 0.5) * 1.1 + (edge ? -1.3 : 0) + (y % 13 === 1 ? 0.5 : 0)
      p.data[y * p.w + x] = tones[clamp(Math.floor(level + dither(x, y)), 0, 4)]!
    }
  }
}

const bottle = (p: Pixels, x: number, y: number, kind: number, color: Color) => {
  const shine = mix(color, hex('#ffffff'), 0.6)
  if (kind === 0) {
    disc(p, x, y - 4, 4, color)
    rect(p, x - 1, y - 12, 3, 5, mix(color, INK, 0.2))
    rect(p, x - 1, y - 13, 3, 2, WOOD_LIGHT)
    rect(p, x - 2, y - 6, 1, 2, shine)
  } else if (kind === 1) {
    poly(p, [[x - 1, y - 12], [x + 2, y - 12], [x + 2, y - 8], [x + 6, y], [x - 5, y], [x - 1, y - 8]], color)
    rect(p, x - 2, y - 13, 5, 1, PAPER)
    rect(p, x - 2, y - 4, 1, 3, shine)
  } else {
    rect(p, x - 2, y - 9, 6, 9, color)
    rect(p, x - 1, y - 11, 4, 2, WOOD_LIGHT)
    rect(p, x - 2, y - 9, 1, 9, shine)
    rect(p, x - 1, y - 6, 4, 3, PAPER)
  }
}

const candle = (p: Pixels, x: number, y: number, tall: number) => {
  rect(p, x - 1, y - tall, 3, tall, hex('#f3e6d4'))
  rect(p, x + 1, y - tall, 1, tall, hex('#c9b0b4'))
  rect(p, x - 2, y - tall + 2, 1, 3, hex('#f3e6d4'))
  rect(p, x, y - tall - 1, 1, 1, INK)
}

const paintFlame = (out: Pixels, x: number, y: number, t: number, halo: number) => {
  const lean = Math.sin(t * 2.3 + x) > 0.5 ? 1 : 0
  glow(out, x, y - 3, halo, halo, CANDLE, 0.34)
  rect(out, x, y - 3, 1, 3, hex('#fff6dc'))
  rect(out, x + lean, y - 4, 1, 2, CANDLE)
  rect(out, x - 1, y - 2, 1, 1, CANDLE)
}

/** Big eyes, no patience. `y` is the perch. */
const paintOwl = (out: Pixels, x: number, y: number, t: number) => {
  const brown = hex('#8a5f52')
  const dark = hex('#563a44')
  const face = hex('#ecd2ae')
  const look = Math.sin(t * 0.33) > 0.55 ? 1 : Math.sin(t * 0.33) < -0.6 ? -1 : 0
  const blink = t % 6.1 < 0.2
  const breath = Math.sin(t * 1.2) > 0 ? 1 : 0
  ellipse(out, x, y - 9, 8, 9, brown)
  poly(out, [[x - 9, y - 12], [x - 5, y - 15], [x - 4, y - 2], [x - 8, y - 3]], dark)
  poly(out, [[x + 10, y - 12], [x + 6, y - 15], [x + 5, y - 2], [x + 9, y - 3]], dark)
  ellipse(out, x, y - 7, 4, 6 + breath * 0.4, face)
  for (const [dx, dy] of [[-2, -9], [1, -9], [-1, -6], [2, -6], [-2, -4], [1, -3]] as const) rect(out, x + dx, y + dy, 1, 2, brown)
  rect(out, x - 3, y, 2, 2, GOLD)
  rect(out, x + 2, y, 2, 2, GOLD)
  const hx = x + look
  ellipse(out, hx, y - 20, 8, 6, brown)
  poly(out, [[hx - 8, y - 21], [hx - 8, y - 29], [hx - 2, y - 25]], dark)
  poly(out, [[hx + 9, y - 21], [hx + 9, y - 29], [hx + 3, y - 25]], dark)
  for (const side of [-1, 1]) {
    disc(out, hx + side * 4 + look, y - 20, 3, face)
    if (blink) rect(out, hx + side * 4 + look - 2, y - 20, 5, 1, dark)
    else {
      disc(out, hx + side * 4 + look, y - 20, 2, GOLD)
      rect(out, hx + side * 4 + look * 2, y - 21, 2, 2, INK)
    }
  }
  rect(out, hx + look, y - 18, 2, 3, hex('#f0a24a'))
}

/** Stirring with one hand, the other one telling the brew what to do. `y` is the ground. */
const paintWizard = (out: Pixels, x: number, y: number, t: number) => {
  const stir = Math.sin(t * 0.9)
  const nod = Math.sin(t * 0.45) > 0.7 ? 1 : 0
  const hy = y - 72 + nod
  // Boots under the robe
  for (const dx of [-7, 5]) {
    rect(out, x + dx - 3, y - 5, 9, 4, hex('#6b4038'))
    rect(out, x + dx + 5, y - 6, 2, 3, hex('#8a5a48'))
    rect(out, x + dx - 3, y - 1, 10, 1, INK)
  }
  // Far arm, up in the air
  const lift = Math.round(Math.sin(t * 0.7) * 2)
  line(out, x + 3, y - 52, x + 15, y - 62 - lift, 7, ROBE_DARK)
  line(out, x + 15, y - 62 - lift, x + 19, y - 68 - lift, 3, mix(SKIN, INK, 0.2))
  // Robe
  poly(out, [[x - 8, y - 56], [x + 7, y - 57], [x + 11, y - 32], [x + 14, y - 4], [x - 15, y - 4], [x - 12, y - 34]], ROBE)
  poly(out, [[x - 8, y - 56], [x - 4, y - 57], [x - 7, y - 30], [x - 8, y - 4], [x - 15, y - 4], [x - 12, y - 34]], ROBE_DARK)
  line(out, x + 4, y - 28, x + 7, y - 6, 1, ROBE_DARK)
  line(out, x + 10, y - 34, x + 12, y - 8, 1, ROBE_LIGHT)
  rect(out, x - 15, y - 6, 29, 2, GOLD)
  rect(out, x - 11, y - 34, 22, 3, hex('#8a5a48'))
  rect(out, x + 5, y - 35, 4, 5, GOLD)
  for (const [dx, dy] of [[-3, -22], [2, -13], [-9, -14], [7, -21], [-5, -44]] as const) {
    rect(out, x + dx, y + dy, 1, 3, GOLD)
    rect(out, x + dx - 1, y + dy + 1, 3, 1, GOLD)
  }
  // Head, beard and hat
  ellipse(out, x + 1, hy, 7, 8, BEARD_DARK)
  ellipse(out, x + 4, hy - 1, 5, 6, SKIN)
  rect(out, x + 9, hy - 1, 3, 2, SKIN)
  rect(out, x + 9, hy + 1, 2, 1, mix(SKIN, INK, 0.2))
  rect(out, x + 6, hy - 2, 1, 2, INK)
  rect(out, x + 5, hy - 4, 5, 1, BEARD)
  poly(out, [[x - 1, hy + 2], [x + 10, hy + 2], [x + 11, hy + 9], [x + 8, hy + 20], [x + 5, hy + 32], [x + 1, hy + 21], [x - 3, hy + 10]], BEARD)
  poly(out, [[x - 1, hy + 2], [x + 2, hy + 3], [x + 2, hy + 18], [x + 5, hy + 32], [x + 1, hy + 21], [x - 3, hy + 10]], BEARD_DARK)
  line(out, x + 6, hy + 9, x + 5, hy + 24, 1, BEARD_DARK)
  rect(out, x + 6, hy + 2, 6, 2, hex('#ffffff'))
  poly(out, [[x - 8, hy - 5], [x + 9, hy - 8], [x + 3, hy - 20], [x - 3, hy - 29], [x - 13, hy - 33], [x - 8, hy - 25]], ROBE)
  poly(out, [[x - 8, hy - 5], [x - 4, hy - 6], [x - 5, hy - 20], [x - 13, hy - 33], [x - 8, hy - 25]], ROBE_DARK)
  line(out, x + 8, hy - 9, x + 3, hy - 19, 1, ROBE_LIGHT)
  ellipse(out, x + 1, hy - 5, 13, 2, ROBE_DARK)
  rect(out, x - 11, hy - 6, 25, 1, ROBE_LIGHT)
  line(out, x - 7, hy - 8, x + 8, hy - 10, 2, GOLD)
  // Near arm on the ladle
  const hx = x + 25 + stir * 4
  line(out, hx + 1, y - 68, hx + 12 + stir * 3, y - 35, 2, WOOD_LIGHT)
  line(out, x - 1, y - 50, x + 9, y - 42, 8, ROBE_LIGHT)
  poly(out, [[x + 5, y - 46], [hx + 1, y - 56], [hx, y - 47], [x + 12, y - 33], [x + 6, y - 37]], ROBE_LIGHT)
  line(out, x + 12, y - 34, hx, y - 47, 1, GOLD)
  ellipse(out, hx + 3, y - 52, 3, 2, SKIN)
}

export const createWizard: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.77)
  const cx = Math.round(w / 2)
  const spread = clamp((w - 234) / 190)
  const rng = createRng(41)
  const ground = floor + 12
  const pot = cx - Math.round(4 + spread * 8)
  const mage = pot - 44

  // ── Through the window ──
  const win = { x: cx + Math.round(30 + spread * 34), half: 27, top: Math.max(18, floor - 142), bottom: floor - 46 }
  const sky = createPixels(w, h)
  gradient(sky, win.top, win.bottom, ['#120e38', '#2b1c62', '#5a2f86', '#a2508f', '#e08a92'], 16)
  const moonX = win.x + 9
  const moonY = win.top + 32
  glow(sky, moonX, moonY, 34, 34, hex('#f6e6ff'), 0.45)
  disc(sky, moonX, moonY, 10, hex('#fbf1e4'))
  for (const [dx, dy, r] of [[-3, -3, 2], [3, 2, 3], [-2, 5, 1]] as const) disc(sky, moonX + dx, moonY + dy, r, hex('#e6d2d8'))
  terrain(sky, (x) => win.bottom - 15 - noise(x / 14, 0, 3) * 20, win.bottom, hex('#4d2c70'))
  terrain(sky, (x) => win.bottom - 5 - noise(x / 9, 0, 8) * 15, win.bottom, hex('#28194a'))
  const stars = createStars(w, win.bottom - 30, 15, 3).filter((s) => s.y > win.top && Math.hypot(s.x - moonX, s.y - moonY) > 13)

  // ── The room at the top of the tower ──
  const room = createPixels(w, h)
  paintStones(room, floor, cx, floor - 60)
  const archHalf = (y: number, half: number, top: number) => {
    // Two arcs that meet in a point
    const rise = half * 1.9
    const k = clamp((y - top) / rise)
    return half * Math.sqrt(1 - (1 - k) ** 2)
  }
  for (let y = win.top - 7; y < win.bottom; y++) {
    const outer = archHalf(y, win.half + 6, win.top - 7)
    rect(room, win.x - outer, y, outer * 2 + 1, 1, (Math.floor(y / 9) + (y < win.top + 30 ? 1 : 0)) % 2 === 0 ? hex('#6a5494') : hex('#584582'))
  }
  for (let y = win.top; y < win.bottom; y++) {
    const inner = archHalf(y, win.half, win.top)
    rect(room, win.x - inner, y, inner * 2 + 1, 1, INK)
    if (inner > 1) rect(room, win.x - inner + 1, y, inner * 2 - 1, 1, 0)
  }
  rect(room, win.x - 1, win.top, 2, win.bottom - win.top, INK)
  for (let y = win.top + 38; y < win.bottom; y += 20) rect(room, win.x - win.half, y, win.half * 2, 1, INK)
  for (let y = win.top - 4; y < win.top; y++) rect(room, win.x - 1, y, 2, 1, hex('#584582'))
  rect(room, win.x - win.half - 10, win.bottom, win.half * 2 + 21, 5, hex('#6a5494'))
  rect(room, win.x - win.half - 10, win.bottom, win.half * 2 + 21, 1, hex('#9a84c8'))
  rect(room, win.x - win.half - 10, win.bottom + 5, win.half * 2 + 21, 1, INK)

  // Beams, with herbs drying
  rect(room, 0, 0, w, 7, WOOD_DARK)
  rect(room, 0, 6, w, 1, WOOD)
  for (let i = 0; i < 9; i++) {
    const x = cx - Math.round(96 + spread * 8) + i * 17
    if (i > 5) break
    const length = 15 + ((i * 7) % 11)
    rect(room, x, 7, 1, 5, hex('#8a6a5a'))
    const tone = [hex('#3f7a5c'), hex('#7a4f8a'), hex('#5a8a4f'), hex('#a5604f')][i % 4]!
    for (let k = -3; k <= 3; k++) {
      line(room, x, 12, x + k * 1.6, 12 + length - Math.abs(k), 1, mix(tone, INK, 0.25))
      ellipse(room, x + k * 1.7, 12 + length - Math.abs(k), 1, 2, tone)
    }
    rect(room, x - 1, 12, 3, 2, GOLD)
  }

  // Shelves of potions and books
  const shelf = Math.min(cx - 62, cx - Math.round(62 + spread * 44))
  const from = Math.max(-20, cx - 210)
  const upTo = shelf - (w < 300 ? 22 : 0)
  const colors = ['#c9485c', '#4fa8c8', '#e8a84a', '#8a5ad0', '#5fc08a', '#d06aa8'].map(hex)
  for (let row = 0; row < 4; row++) {
    const y = floor - 18 - row * 27
    if (y < 52) break
    rect(room, from, y - 26, upTo - from, 26, mix(INK, WOOD_DARK, 0.45))
    for (let x = from + 5; x < upTo - 7; ) {
      if (rng() < (row % 2 === 0 ? 0.3 : 0.72)) {
        bottle(room, x + 2, y, Math.floor(rng() * 3), mix(colors[Math.floor(rng() * 6)]!, INK, 0.12))
        x += 13
      } else {
        const bw = 3 + Math.floor(rng() * 4)
        const bh = 13 + Math.floor(rng() * 8)
        const color = mix(colors[Math.floor(rng() * 6)]!, INK, 0.5)
        rect(room, x, y - bh, bw, bh, color)
        rect(room, x, y - bh + 3, bw, 1, GOLD)
        rect(room, x, y - bh, 1, bh, mix(color, CANDLE, 0.3))
        x += bw + 1
      }
    }
    rect(room, from, y, upTo - from, 3, WOOD)
    rect(room, from, y, upTo - from, 1, WOOD_LIGHT)
  }
  const high = Math.max(52, floor - 18 - 3 * 27) - 28
  rect(room, upTo, high, 4, floor - high, WOOD)
  rect(room, upTo, high, 1, floor - high, WOOD_LIGHT)
  rect(room, from, high, upTo - from + 4, 3, WOOD)
  rect(room, from, high, upTo - from + 4, 1, WOOD_LIGHT)
  rect(room, from, floor - 15, upTo - from, 15, WOOD_DARK)

  // Flagstones
  const flags = ['#4a3a72', '#382b5a', '#271e43', '#191230', '#0f0a1e'].map(hex)
  for (let y = floor; y < h; y++) {
    const depth = 40 / (y - floor + 40)
    const row = Math.floor((1 - depth) * 9)
    for (let x = 0; x < w; x++) {
      const u = ((x - cx) * depth) / 24 + (row % 2) * 0.5 + 50
      const edge = u - Math.floor(u) < 0.05 || Math.floor((1 - 40 / (y - floor + 41)) * 9) !== row
      const k = ((y - floor) / (h - floor)) * 4.3 + (noise(Math.floor(u) * 3.1, row * 5.7, 2) - 0.5) * 0.9 + (edge ? 1 : 0)
      room.data[y * w + x] = flags[clamp(Math.floor(k + dither(x, y)), 0, 4)]!
    }
  }

  // ── Table with the crystal ball ──
  const table = createPixels(w, h)
  const desk = floor - 18
  const tx = cx + Math.round(52 + spread * 52)
  const tw = 82
  for (const dx of [6, tw - 10]) {
    poly(table, [[tx + dx, desk + 6], [tx + dx + 5, desk + 6], [tx + dx + 4, floor + 12], [tx + dx + 1, floor + 12]], WOOD)
    rect(table, tx + dx - 1, floor + 9, 7, 3, WOOD_LIGHT)
  }
  rect(table, tx + 10, floor + 3, tw - 20, 2, WOOD_DARK)
  rect(table, tx, desk, tw, 4, WOOD_LIGHT)
  rect(table, tx, desk, tw, 1, hex('#c48f7c'))
  rect(table, tx, desk + 4, tw, 3, WOOD)
  // A cloth with moons hangs in front
  poly(table, [[tx + 16, desk], [tx + 52, desk], [tx + 52, desk + 13], [tx + 34, desk + 21], [tx + 16, desk + 13]], hex('#3a2870'))
  line(table, tx + 16, desk + 13, tx + 34, desk + 21, 1, GOLD)
  line(table, tx + 52, desk + 13, tx + 34, desk + 21, 1, GOLD)
  disc(table, tx + 34, desk + 9, 4, GOLD)
  disc(table, tx + 36, desk + 8, 3, hex('#3a2870'))
  const ball = tx + 34
  poly(table, [[ball - 7, desk], [ball + 8, desk], [ball + 4, desk - 4], [ball - 3, desk - 4]], GOLD)
  rect(table, ball - 7, desk - 1, 15, 1, hex('#9a6a3a'))
  candle(table, tx + 7, desk, 13)
  candle(table, tx + 12, desk, 8)
  // Books and a quill
  for (const [i, [dx, bw, color]] of ([[56, 23, '#8a3f5c'], [58, 20, '#3f7a7c'], [57, 21, '#a5703f']] as const).entries()) {
    rect(table, tx + dx, desk - 5 - i * 5, bw, 5, hex(color))
    rect(table, tx + dx + 1, desk - 4 - i * 5, bw - 3, 3, PAPER)
    rect(table, tx + dx, desk - 5 - i * 5, 3, 5, mix(hex(color), INK, 0.2))
  }
  rect(table, tx + 64, desk - 19, 6, 4, INK)
  line(table, tx + 67, desk - 19, tx + 76, desk - 36, 1, BEARD)
  line(table, tx + 70, desk - 25, tx + 76, desk - 35, 3, BEARD)
  line(table, tx + 70, desk - 25, tx + 76, desk - 35, 1, BEARD_DARK)

  // ── Cauldron ──
  const mouth = ground - 38
  const cauldron = createPixels(w, h)
  const iron = ['#1a1530', '#2b2348', '#413666', '#6b5c96'].map(hex)
  for (const side of [-1, 1]) line(cauldron, pot + side * 16, ground - 15, pot + side * 21, ground, 3, iron[2]!)
  for (let dy = -17; dy <= 13; dy++) {
    const half = 25 * Math.sqrt(1 - (dy / 17.5) ** 2 * (dy < 0 ? 0.42 : 1))
    for (let dx = -Math.round(half); dx <= half; dx++) {
      const light = 1.5 - dx / 22 - dy / 20 + (Math.abs(dx) > half - 2 ? 0.7 : 0)
      dot(cauldron, pot + dx, mouth + 16 + dy, iron[clamp(Math.floor(light + dither(pot + dx, dy + 32)), 0, 3)]!)
    }
  }
  ellipse(cauldron, pot, mouth, 25, 5, iron[3]!)
  ellipse(cauldron, pot, mouth, 23, 4, iron[0]!)
  for (const side of [-1, 1]) {
    disc(cauldron, pot + side * 25, mouth + 8, 3, iron[3]!)
    disc(cauldron, pot + side * 25, mouth + 8, 1, iron[0]!)
  }
  for (const side of [-1, 1]) line(cauldron, pot - side * 14, ground + 2, pot + side * 14, ground - 2, 3, WOOD)

  const brewLight = bakeGlow(w, h, pot, mouth - 8, 118, 92)
  const circle = bakeGlow(w, h, pot, ground + 6, 120, 30, floor)
  const ballX = ball
  const ballY = desk - 13
  const candles = [[-0.86, 0.08, 10], [-0.58, 0.2, 8], [0.1, 0.34, 11], [0.68, 0.1, 9], [0.95, 0.34, 9]] as const

  const paintBook = (out: Pixels, x: number, y: number, t: number) => {
    const bob = Math.round(Math.sin(t * 0.8) * 2)
    const by = y + bob
    glow(out, x, by, 30, 22, hex('#c9a0ff'), 0.34)
    poly(out, [[x - 17, by - 5], [x, by], [x + 17, by - 5], [x + 17, by + 7], [x, by + 12], [x - 17, by + 7]], hex('#8a3f5c'))
    poly(out, [[x - 15, by - 7], [x - 7, by - 7], [x, by - 2], [x, by + 9], [x - 7, by + 5], [x - 15, by + 5]], PAPER)
    poly(out, [[x + 16, by - 7], [x + 8, by - 7], [x + 1, by - 2], [x + 1, by + 9], [x + 8, by + 5], [x + 16, by + 5]], mix(PAPER, hex('#c9a0ff'), 0.2))
    for (let i = 0; i < 3; i++) {
      line(out, x - 13, by - 4 + i * 3, x - 4, by - 2 + i * 3, 1, hex('#a58a9c'))
      line(out, x + 5, by - 2 + i * 3, x + 14, by - 4 + i * 3, 1, hex('#a58a9c'))
    }
    // A page turns by itself
    const turn = (t % 9) / 1.1
    if (turn < 1) {
      const a = Math.PI * (1 - turn)
      poly(out, [[x, by - 2], [x + Math.cos(a) * -15, by - 5 - Math.sin(a) * 11], [x + Math.cos(a) * -15, by + 6 - Math.sin(a) * 11], [x, by + 9]], hex('#fff6e0'))
    }
  }

  return {
    paint(out, t) {
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#f4e8ff'))
      // A dragon goes past, far away
      const fly = ((t * 3.2) % 150) - 30
      const dx = win.x - 40 + fly
      const dy = win.top + 58 - fly * 0.16
      const flap = Math.sin(t * 3.1) * 4
      const shade = hex('#1d1238')
      line(out, dx - 7, dy + 1, dx + 5, dy, 2, shade)
      line(out, dx - 13, dy + 3, dx - 7, dy + 1, 1, shade)
      rect(out, dx + 5, dy - 2, 3, 2, shade)
      poly(out, [[dx - 3, dy], [dx + 3, dy], [dx - 5, dy - 2 - flap]], shade)
      poly(out, [[dx - 2, dy], [dx + 3, dy], [dx + 1, dy - 3 - flap]], shade)
      overlay(out, room)
      paintOwl(out, win.x - 13, win.bottom - 1, t)

      const pulse = 0.5 + (noise(t * 0.8, 0, 4) - 0.5) * 0.14
      brewLight(out, BREW_DARK, pulse)
      // Chalk circle on the floor
      for (let i = 0; i < 260; i++) {
        const a = (i / 260) * Math.PI * 2
        for (const [rx, ry] of [[74, 15], [64, 12]] as const) tint(out, pot + Math.cos(a) * rx, ground + 3 + Math.sin(a) * ry, BREW, 0.5)
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.04
        const x = pot + Math.cos(a) * 69
        const y = ground + 3 + Math.sin(a) * 13.5
        tint(out, x, y, BREW_LIGHT, 0.8)
        tint(out, x + (i % 2), y - 1, BREW_LIGHT, 0.8)
      }
      circle(out, BREW, 0.2)

      paintShadow(out, tx + tw / 2, floor + 12, 42, 0.4)
      overlay(out, table)
      // Crystal ball: a small storm inside
      disc(out, ballX, ballY, 9, hex('#3f2f8a'))
      for (let yy = -8; yy <= 8; yy++) {
        for (let xx = -8; xx <= 8; xx++) {
          const d = Math.hypot(xx, yy)
          if (d > 8.4) continue
          const swirl = noise(Math.atan2(yy, xx) * 1.6 + d * 0.3 + t * 0.35 + 8, d / 3.4 - t * 0.3, 12)
          if (swirl * 1.3 - 0.2 > dither(ballX + xx, ballY + yy)) dot(out, ballX + xx, ballY + yy, swirl > 0.6 ? hex('#a9e6ff') : hex('#7d6ae0'))
        }
      }
      rect(out, ballX - 5, ballY - 6, 3, 2, hex('#ffffff'))
      rect(out, ballX - 6, ballY - 4, 1, 2, hex('#dff4ff'))
      glow(out, ballX, ballY, 26, 24, hex('#9a8cff'), 0.4)
      paintFlame(out, tx + 7, desk - 13, t, 20)
      paintFlame(out, tx + 12, desk - 8, t + 2, 16)

      paintShadow(out, mage, ground, 18, 0.45)
      paintShadow(out, pot, ground + 1, 26, 0.5)
      paintFire(out, pot - 1, ground - 1, 30, 17, t)
      overlay(out, cauldron)
      glow(out, pot, ground - 5, 36, 17, FIRELIGHT, 0.5 * fireLevel(t))
      // The brew
      for (let yy = -3; yy <= 4; yy++) {
        const half = 22 * Math.sqrt(1 - (yy / 4.4) ** 2)
        for (let xx = -Math.round(half); xx <= half; xx++) {
          const level = noise(xx / 6 + t * 0.5, yy / 2 - t * 0.3, 31)
          dot(out, pot + xx, mouth + yy, level > 0.62 ? BREW_LIGHT : level > 0.36 ? BREW : BREW_DARK)
        }
      }
      for (let i = 0; i < 5; i++) {
        const age = (t * 0.35 + i * 0.21) % 1
        const bx = pot + [-13, 9, -4, 15, 2][i]!
        const r = Math.round(1 + age * 2)
        disc(out, bx, mouth - Math.round(age * 2), r, BREW)
        rect(out, bx - 1, mouth - Math.round(age * 2) - r + 1, 1, 1, BREW_LIGHT)
      }
      paintWizard(out, mage, ground, t)
      // The rim goes in front of the ladle
      for (let a = 0.05; a < Math.PI; a += 0.03) rect(out, pot + Math.cos(a) * 24, mouth + Math.sin(a) * 5, 1, 2, iron[3]!)

      // Smoke that turns from green to violet as it climbs
      for (let i = 0; i < 11; i++) {
        const age = (t * 0.085 + i / 11) % 1
        const sx = pot + Math.sin(age * 6 + i * 0.4) * (4 + age * 15)
        const sy = mouth - 6 - age * 92
        const r = 3 + age * 9
        const color = mix(BREW, hex('#b07af0'), age * 1.3)
        for (let yy = -r; yy <= r; yy++) {
          for (let xx = -r; xx <= r; xx++) {
            const d = Math.hypot(xx, yy) / r
            if (d < 1 && (1 - d) * (1 - age) * 1.1 > dither(Math.round(sx + xx), Math.round(sy + yy))) tint(out, sx + xx, sy + yy, color, 0.34)
          }
        }
      }
      for (let i = 0; i < 16; i++) {
        const age = (t * (0.07 + (i % 4) * 0.015) + i * 0.137) % 1
        const a = i * 2.4 + age * 7
        const x = pot + Math.cos(a) * (8 + age * 26)
        const y = mouth - 4 - age * 84 + Math.sin(a) * 4
        const color = i % 3 === 0 ? GOLD : i % 3 === 1 ? BREW_LIGHT : hex('#e0b8ff')
        tint(out, x, y, color, 1 - age)
        if (i % 4 === 0) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) tint(out, x + ox, y + oy, color, (1 - age) * 0.5)
      }

      paintBook(out, cx - Math.round(40 + spread * 28), Math.round(floor - 112), t)
      for (const [i, [k, v, tall]] of candles.entries()) {
        const x = Math.round(cx + k * Math.min(w * 0.46, 190))
        const y = Math.round(26 + v * (floor - 110) + Math.sin(t * 0.6 + i * 1.7) * 2.4)
        candle(out, x, y + tall, tall)
        rect(out, x - 1, y + tall, 2, 2, hex('#c9b0b4'))
        paintFlame(out, x, y, t + i, 22)
      }
    },
  }
}
