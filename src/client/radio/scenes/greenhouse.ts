/** Invernadero: watering time in an old glasshouse, with the morning coming in through the roof. */
import {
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
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { facingPen, paintShadow, paintSide, type Figure } from './figures.ts'
import { paintTiles } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const IRON = hex('#2c564f')
const IRON_LIGHT = hex('#73a794')
const INK = hex('#14292b')
const CLAY = hex('#c4704f')
const CLAY_LIGHT = hex('#e59a70')
const CLAY_DARK = hex('#8a4a3e')
const WOOD = hex('#8d6748')
const WOOD_LIGHT = hex('#c39a6b')
const SUN = hex('#fff3c8')

/** From the shade to the light. */
const GREENS = ['#1d4a42', '#2a6650', '#3f8a5c', '#6cb06b', '#a9d184'].map(hex)
const BLOOMS = ['#f2a0a8', '#f7d37a', '#e9745f', '#f4efe6', '#b98fd0'].map(hex)

const GARDENER: Figure = {
  skin: hex('#d99a6e'),
  hair: hex('#3b2430'),
  top: hex('#d9a441'),
  trousers: hex('#3f5f7a'),
  shoes: hex('#6b4a3c'),
  style: 'bun',
}

/** An arched palm leaf with its leaflets hanging from the rib. */
const frond = (p: Pixels, x: number, y: number, angle: number, length: number, droop: number, tone: number) => {
  for (let k = 0; k <= length; k++) {
    const at = k / length
    const px = x + Math.cos(angle) * k
    const py = y + Math.sin(angle) * k + droop * at * at * length
    const leaf = Math.sin(Math.min(1, at * 1.15 + 0.12) * Math.PI) * length * 0.24 + 1
    if (k % 2 === 0) {
      line(p, px, py, px + Math.cos(angle) * 3 - leaf * 0.25, py + leaf, 1, GREENS[Math.max(0, tone - 1)]!)
      line(p, px, py, px + Math.cos(angle) * leaf * 0.7, py - leaf * 0.28, 1, GREENS[tone]!)
    }
    rect(p, px, py, 1, 1, GREENS[Math.min(4, tone + 1)]!)
  }
}

const palm = (p: Pixels, x: number, base: number, height: number, lean: number, tone: number, size = 40) => {
  for (let y = 0; y < height; y++) {
    const k = y / height
    const half = Math.round(4 - k * 1.6)
    const tx = x + lean * k * k
    rect(p, tx - half, base - y, half * 2 + 1, 1, y % 5 === 0 ? CLAY_DARK : hex('#7d5b45'))
    rect(p, tx - half, base - y, 1, 1, hex('#a98560'))
  }
  const top = base - height
  const cx = x + lean
  for (const [a, k, droop] of [[-2.9, 0.9, 0.75], [-0.2, 0.9, 0.75], [-2.55, 1.05, 0.6], [-0.55, 1.05, 0.6], [-2.15, 1, 0.38], [-1, 1, 0.38], [-1.6, 0.85, 0.1]] as const) {
    frond(p, cx, top, a, size * k, droop, tone)
  }
}

/** A broad leaf on its stalk: banana trees and the like. */
const broadLeaf = (p: Pixels, x: number, y: number, angle: number, length: number, color: Color, rib: Color) => {
  const width = length * 0.2
  for (let k = 0; k <= length; k += 0.5) {
    const at = k / length
    const px = x + Math.cos(angle) * k
    const py = y + Math.sin(angle) * k + at * at * length * 0.25
    const half = at < 0.18 ? 0 : Math.sin(((at - 0.18) / 0.82) ** 0.8 * Math.PI) * width
    for (let s = -half; s <= half; s += 0.5) {
      const split = Math.floor(k) % 7 === 0 && Math.abs(s) > half * 0.5
      if (!split) rect(p, px - Math.sin(angle) * s, py + Math.cos(angle) * s, 1, 1, s * Math.cos(angle) > half * 0.1 ? mix(color, INK, 0.22) : color)
    }
    rect(p, px, py, 1, 1, rib)
  }
}

const pot = (p: Pixels, x: number, y: number, half: number, tall: number) => {
  poly(p, [[x - half, y - tall], [x + half + 1, y - tall], [x + half - 1, y], [x - half + 2, y]], CLAY)
  poly(p, [[x + half * 0.3, y - tall], [x + half + 1, y - tall], [x + half - 1, y], [x + half * 0.3, y]], CLAY_DARK)
  rect(p, x - half - 1, y - tall - 2, half * 2 + 3, 3, CLAY)
  rect(p, x - half - 1, y - tall - 2, half * 2 + 3, 1, CLAY_LIGHT)
}

/** Something small to grow in a pot; each kind has its own shape. */
const seedling = (p: Pixels, x: number, y: number, kind: number, tall: number) => {
  if (kind === 0) {
    for (let i = -3; i <= 3; i++) {
      line(p, x, y, x + i * tall * 0.24, y - tall * (1 - Math.abs(i) * 0.13), 1, GREENS[2]!)
      disc(p, x + i * tall * 0.24, y - tall * (1 - Math.abs(i) * 0.13), 1, BLOOMS[(i + 3) % 3]!)
    }
  } else if (kind === 1) {
    for (let i = -4; i <= 4; i++) line(p, x + i * 0.4, y, x + i * tall * 0.2, y - tall + Math.abs(i) * tall * 0.16, 2, GREENS[2 + (Math.abs(i) % 3)]!)
  } else if (kind === 2) {
    rect(p, x, y - tall * 0.5, 1, tall * 0.5, WOOD)
    disc(p, x, y - tall * 0.72, Math.round(tall * 0.36), GREENS[1]!)
    disc(p, x - 1, y - tall * 0.8, Math.round(tall * 0.25), GREENS[2]!)
    for (const [dx, dy] of [[-3, -0.6], [3, -0.7], [0, -0.95], [-1, -0.45]] as const) rect(p, x + dx, y + dy * tall, 2, 2, BLOOMS[2]!)
  } else {
    rect(p, x - 2, y - tall * 0.8, 5, tall * 0.8, GREENS[2]!)
    rect(p, x - 1, y - tall * 0.8 - 1, 3, 1, GREENS[2]!)
    rect(p, x - 1, y - tall * 0.8, 1, tall * 0.8, GREENS[4]!)
    rect(p, x + 3, y - tall * 0.5, 3, 2, GREENS[2]!)
    rect(p, x + 5, y - tall * 0.7, 2, tall * 0.25, GREENS[2]!)
    rect(p, x - 1, y - tall * 0.8 - 3, 3, 2, BLOOMS[0]!)
  }
}

export const createGreenhouse: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w / 2)
  const eave = floor - 66
  const top = Math.round(Math.max(h * 0.05, floor - Math.max(178, h * 0.62)))
  const radius = Math.round(Math.min(w * 0.5 + 26, 182))
  const rng = createRng(17)

  // ── Outside: a garden in the mist ──
  const outside = createPixels(w, h)
  gradient(outside, 0, floor, ['#7db4b4', '#a3cfc0', '#cfe5c6', '#f3eec9'], 16)
  const sunX = cx - Math.round(Math.min(w * 0.3, 118))
  const sunY = top + 34
  glow(outside, sunX, sunY, 130, 100, hex('#fff9dd'), 0.75)
  for (const [base, tall, scale, seed, color] of [[eave - 4, 46, 34, 3, '#a9cfb4'], [eave + 14, 40, 22, 8, '#83b59e'], [eave + 36, 30, 16, 13, '#629a86']] as const) {
    terrain(outside, (x) => base - noise(x / scale, 0, seed) * tall - noise(x / 5, 1, seed) * 7, floor, (x, y, at) => mix(hex(color), hex('#d5e6c8'), Math.floor(clamp((y - at) / 60) * 5 + dither(x, y)) / 8))
  }

  // ── Iron and glass ──
  const frame = createPixels(w, h)
  const arch = (k: number, a: number) => [cx + Math.cos(a) * radius * k, eave - Math.sin(a) * (eave - top) * k] as const
  // Plain panes at both sides of the nave
  for (let x = cx % 22; x < w; x += 22) rect(frame, x, 0, 1, floor, IRON)
  for (let y = eave % 18; y < eave; y += 18) rect(frame, 0, y, w, 1, IRON)
  for (let y = 0; y < eave; y++) {
    const half = radius * Math.sqrt(Math.max(0, 1 - ((eave - y) / (eave - top)) ** 2))
    if (y >= top) rect(frame, cx - half, y, half * 2, 1, 0)
  }
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI
    const [x0, y0] = arch(0.24, a)
    const [x1, y1] = arch(1, a)
    line(frame, x0, y0, x1, y1, i % 3 === 0 ? 2 : 1, IRON)
  }
  for (const [k, thick] of [[0.24, 2], [0.5, 1], [0.76, 1], [1, 4]] as const) {
    let from = arch(k, 0)
    for (let i = 1; i <= 48; i++) {
      const to = arch(k, (i / 48) * Math.PI)
      line(frame, from[0], from[1], to[0], to[1], thick, IRON)
      if (thick === 4) line(frame, from[0], from[1] - 2, to[0], to[1] - 2, 1, IRON_LIGHT)
      from = to
    }
  }
  disc(frame, cx, eave, 4, IRON)
  rect(frame, 0, eave, w, 5, IRON)
  rect(frame, 0, eave, w, 1, IRON_LIGHT)
  for (let x = (cx % 11) + 5; x < w; x += 11) disc(frame, x, eave + 8, 2, IRON)
  for (let x = (cx % 22) + 11; x < w; x += 22) rect(frame, x, eave + 4, 1, floor - eave - 4, IRON)
  rect(frame, 0, floor - 19, w, 2, IRON)
  // Pillars of the nave, and a low brick wall with the door in the middle
  rect(frame, 0, floor - 11, w, 11, hex('#8a6a58'))
  for (let y = 0; y < 3; y++) for (let x = (y % 2) * 5 - 4; x < w; x += 10) rect(frame, x, floor - 10 + y * 4, 9, 3, hex(['#b98a6c', '#a87a60', '#c49a7a'][(x * 7 + y * 5) % 3 < 0 ? 0 : (x * 7 + y * 5) % 3]!))
  for (const side of [-1, 1]) {
    const x = cx + side * Math.min(radius, w / 2 - 6)
    rect(frame, x - 3, eave, 7, floor - eave, IRON)
    rect(frame, x - 3, eave, 1, floor - eave, IRON_LIGHT)
    rect(frame, x - 5, floor - 6, 11, 6, IRON)
  }
  // ── Floor ──
  paintTiles(frame, floor, hex('#c8cfae'), hex('#86a894'), hex('#14302f'), 26, cx)
  for (let y = floor; y < floor + 3; y++) for (let x = 0; x < w; x++) tint(frame, x, y, INK, 0.3 - (y - floor) * 0.09)

  // ── Beds along the glass ──
  const beds = createPixels(w, h)
  for (let x = -4; x < w + 6; x += 7) {
    const near = Math.abs(x - cx)
    if (near < 24) continue
    const tall = 12 + rng() * 22 + clamp((near - 60) / 90) * 14
    const tone = Math.floor(rng() * 3)
    if (rng() < 0.4) for (let i = -2; i <= 2; i++) broadLeaf(beds, x, floor, -Math.PI / 2 + i * 0.42, tall, GREENS[tone]!, GREENS[tone + 1]!)
    else for (let i = -3; i <= 3; i++) line(beds, x, floor, x + i * 3, floor - tall + Math.abs(i) * 4, 1, GREENS[tone + 1]!)
    if (rng() < 0.45) for (let i = 0; i < 4; i++) disc(beds, x + rng() * 12 - 6, floor - tall * (0.5 + rng() * 0.5), 1, BLOOMS[Math.floor(rng() * 5)]!)
  }
  // The mist keeps them behind everything else
  for (let y = 0; y < floor; y++) for (let x = 0; x < w; x++) if (beds.data[y * w + x] !== 0) beds.data[y * w + x] = mix(beds.data[y * w + x]!, hex('#b9d6b8'), 0.34)

  // ── Big plants in tubs ──
  const big = createPixels(w, h)
  const left = cx - Math.round(Math.min(w * 0.37, 132))
  const right = cx + Math.round(Math.min(w * 0.4, 146))
  palm(big, left, floor - 10, Math.round(Math.min(96, h * 0.34)), 10, 2, 50)
  palm(big, left - 84, floor - 2, 66, -8, 1, 44)
  const tub = (x: number, y: number, half: number) => {
    rect(big, x - half, y - 20, half * 2 + 1, 20, WOOD)
    for (let dx = -half; dx <= half; dx += 5) rect(big, x + dx, y - 20, 1, 20, hex('#6b4a38'))
    rect(big, x - half - 1, y - 21, half * 2 + 3, 2, WOOD_LIGHT)
    rect(big, x - half, y - 7, half * 2 + 1, 2, IRON)
    rect(big, x - half, y - 15, half * 2 + 1, 2, IRON)
  }
  tub(left, floor + 9, 14)
  for (const [a, length, tone] of [[-2.75, 46, 1], [-0.35, 46, 1], [-2.3, 62, 2], [-0.8, 62, 2], [-1.95, 74, 1], [-1.2, 76, 3], [-1.58, 82, 2]] as const) broadLeaf(big, right, floor - 8, a, length, GREENS[tone]!, GREENS[4]!)
  tub(right, floor + 9, 13)
  palm(big, right + 76, floor, 74, 12, 1, 46)

  // ── A stand with steps full of pots ──
  const standX = cx + Math.round(Math.min(w * 0.05, 18))
  const ground = floor + 14
  const stand = createPixels(w, h)
  const steps = [[0, 20], [22, 32], [44, 44]] as const
  for (const [dx, tall] of steps) {
    for (const side of [1, 20]) rect(stand, standX + dx + side, ground - tall, 2, tall, hex('#6b4a38'))
    rect(stand, standX + dx, ground - tall, 24, 3, WOOD)
    rect(stand, standX + dx, ground - tall, 24, 1, WOOD_LIGHT)
    rect(stand, standX + dx + 2, ground - tall + 10, 20, 1, hex('#6b4a38'))
  }
  for (const [i, [dx, tall]] of steps.entries()) {
    for (const [k, side] of [6, 17].entries()) {
      pot(stand, standX + dx + side, ground - tall, 4, 7)
      seedling(stand, standX + dx + side, ground - tall - 9, (i * 2 + k) % 4, 12 + ((i + k) % 3) * 3)
    }
  }
  pot(stand, standX + 12, ground, 5, 8)
  seedling(stand, standX + 12, ground - 10, 1, 9)

  // ── Hanging baskets ──
  const baskets = [-0.3, 0.3, 0.64].map((k, i) => {
    const x = Math.round(cx + k * Math.min(w * 0.62, 204))
    const from = eave - Math.sqrt(Math.max(0, 1 - ((x - cx) / radius) ** 2)) * (eave - top)
    return { x, from, y: Math.round(eave - 52 + (i % 2) * 16), seed: i }
  })
  const paintBasket = (out: Pixels, { x, from, y, seed }: (typeof baskets)[number], t: number) => {
    const swing = Math.sin(t * 0.6 + seed * 1.9) * 1.4
    const bx = Math.round(x + swing)
    line(out, x, from, bx - 7, y, 1, IRON)
    line(out, x, from, bx + 7, y, 1, IRON)
    for (let i = -4; i <= 4; i++) {
      const length = 10 + (((i + 5) * (seed + 3) * 7) % 13)
      for (let k = 0; k < length; k++) {
        const lx = bx + i * 2.4 + Math.sin(k * 0.45 + i + t * 0.5) * 1.2
        if (k > 6 || Math.abs(i) > 2) rect(out, lx, y + 1 + k, k % 3 === 0 ? 3 : 2, 1, GREENS[1 + ((k + i + 9) % 3)]!)
      }
    }
    ellipse(out, bx, y + 2, 9, 5, CLAY_DARK)
    rect(out, bx - 9, y - 1, 19, 4, CLAY)
    rect(out, bx - 9, y - 1, 19, 1, CLAY_LIGHT)
    for (let i = -4; i <= 4; i++) {
      disc(out, bx + i * 2, y - 3 - ((i * 5 + seed + 20) % 3), 2, GREENS[2 + ((i + 8) % 2)]!)
      if ((i + seed) % 2 === 0) disc(out, bx + i * 2, y - 5 - ((i * 3 + 21) % 3), 1, BLOOMS[(seed + i + 8) % 5]!)
    }
  }

  // ── Sunbeams, worked out once ──
  const beams: [at: number, level: number][] = []
  for (let y = top; y < h; y++) {
    const fade = clamp(1.1 - (y - top) / (h - top))
    for (let x = 0; x < w; x++) {
      const along = (x - (y - sunY) * 0.62 - sunX) / 30
      const band = noise(along, 0, 29)
      if (Math.abs(along) < 5.5 && band > 0.46 && fade * (1 - Math.abs(along) / 6) * 1.3 > dither(x, y)) beams.push([y * w + x, 0.16 + (band - 0.46) * 0.3])
    }
  }

  // Leaves right in front of us, out of the light
  const near = createPixels(w, h)
  const shade = hex('#123630')
  for (const [x, y, flip] of [[-6, h + 4, 1], [w + 6, h + 4, -1]] as const) {
    for (const [a, length] of [[-0.35, 60], [-0.75, 66], [-1.15, 62], [-1.5, 48]] as const) broadLeaf(near, x, y, flip === 1 ? a : -Math.PI - a, length, shade, hex('#1f5145'))
  }

  const person = standX - 46
  const runs = Array.from({ length: Math.round(w / 9) }, () => ({ x: Math.floor(rng() * w), y: rng(), speed: 9 + rng() * 16 }))

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(outside.data)
      if (weather > 0) for (let i = 0; i < floor * w; i++) out.data[i] = mix(out.data[i]!, hex('#6f9a9c'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#f2fff8'), floor)
      paintRain(out, t, weather, hex('#effaf2'), floor)
      // Drops run down the panes
      if (weather > 0) {
        for (const { x, y, speed } of runs) {
          const at = (y * floor + t * speed) % floor
          for (let k = 0; k < 12; k++) tint(out, x + Math.round(Math.sin((at - k) * 0.12 + x) * 1.2), at - k, hex('#f4fff6'), 0.55 * (1 - k / 12) * weather)
        }
      }
      overlay(out, frame)
      overlay(out, beds)
      for (const basket of baskets) paintBasket(out, basket, t)
      for (const x of [left, right]) paintShadow(out, x, floor + 9, 19, 0.35)
      overlay(out, big)
      paintShadow(out, standX + 34, ground, 38, 0.35)
      overlay(out, stand)

      // Tips the can for a while, then lets it rest
      const tip = clamp(Math.sin(t * 0.4) * 2.4 + 0.9)
      const lift = Math.round(tip * 5)
      paintShadow(out, person, ground, 13)
      const handY = 20 - lift
      paintSide(out, person, ground, GARDENER, { hand: [19, handY], farHand: [15, handY + 4], nod: 1 })
      // Apron
      const pen = facingPen(out, person, ground, 1)
      pen.poly([[-3, -52], [8, -52], [9, -28], [-2, -28]], hex('#4f8a78'))
      pen.rect(-3, -52, 11, 1, hex('#8fc0a8'))
      pen.rect(3, -43, 5, 5, hex('#3c7264'))
      paintSideArm(out, person, ground, handY)
      // Watering can
      const cy = -62 + handY + 2
      const drop = Math.round(tip * 4)
      const can = hex('#5b8fa8')
      pen.poly([[18, cy], [32, cy + drop * 0.6], [31, cy + 12 + drop * 0.3], [17, cy + 11]], can)
      pen.line(18, cy + 1, 17, cy + 10, 2, hex('#a5cfdd'))
      pen.line(30, cy + 9, 41, cy - 2 + drop * 1.4, 2, can)
      pen.line(40, cy - 4 + drop * 1.4, 43, cy + 1 + drop * 1.4, 2, hex('#a5cfdd'))
      pen.line(20, cy - 1, 27, cy - 1 + drop * 0.5, 1, hex('#a5cfdd'))
      if (tip > 0.8) {
        for (let i = 0; i < 12; i++) {
          const age = (t * 1.5 + i / 12) % 1
          const x = person + 43 + (i % 4) * 1.5 + age * (3 + (i % 4))
          const y = ground + cy + 6 + age * age * 14
          tint(out, x, y, hex('#eafcff'), 0.85)
          tint(out, x, y - 1, hex('#bfe6ee'), 0.6)
        }
      }

      if (weather < 1) for (const [at, level] of beams) out.data[at] = mix(out.data[at]!, SUN, level * (1 - weather))

      // Two butterflies, or nobody when it rains
      if (weather === 0) {
        for (const [i, color] of [hex('#f59a5c'), hex('#fdf6e4')].entries()) {
          const a = t * 0.23 + i * 2.4
          const x = cx + Math.sin(a) * Math.min(w * 0.36, 120) + Math.sin(a * 3.1) * 12
          const y = floor - 74 + Math.sin(a * 1.7 + i) * 22 + Math.sin(t * 2.4 + i) * 2
          const open = Math.sin(t * 9 + i) > 0
          rect(out, x, y, 1, 3, INK)
          rect(out, x - (open ? 3 : 1), y - 1, open ? 3 : 1, 3, color)
          rect(out, x + 1, y - 1, open ? 3 : 1, 3, color)
        }
      }
      overlay(out, near)
    },
  }
}

/** The near arm again, on top of the apron. */
const paintSideArm = (out: Pixels, x: number, y: number, handY: number) => {
  const sleeve = mix(GARDENER.top, hex('#ffffff'), 0.1)
  const sy = y - 62
  line(out, x, sy, x + 7, sy + handY * 0.5 + 4, 6, sleeve)
  line(out, x + 7, sy + handY * 0.5 + 4, x + 17, sy + handY, 5, sleeve)
  ellipse(out, x + 19, sy + handY, 2, 2, GARDENER.skin)
}
