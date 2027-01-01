/** Selva: a forgotten temple next to a waterfall. */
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
  reflect,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

const MIST = hex('#cfeec0')
const LEAF_DARK = hex('#0c2e2a')
const STONE = hex('#7f8f78')
const STONE_LIGHT = hex('#b9c49a')
const STONE_DARK = hex('#4c6258')
const INK = hex('#07201f')

/** A fan of pointed leaves. */
const paintFern = (p: Pixels, x: number, y: number, size: number, from: number, to: number, count: number, tones: readonly Color[]) => {
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / (count - 1)
    const length = size * (0.8 + noise(i * 3.1, x, 4) * 0.4)
    const color = tones[i % tones.length]!
    for (let k = 0; k < length; k++) {
      const u = k / length
      const droop = u * u * length * 0.42
      const px = x + Math.cos(a) * k
      const py = y + Math.sin(a) * k + droop
      const leaf = Math.sin(u * Math.PI) * size * 0.13 + 1
      const back = Math.cos(a) >= 0 ? -1 : 1
      if (k % 3 === 0) for (const side of [-1, 1]) line(p, px, py, px + back * leaf * 0.7, py + side * leaf, 2, color)
      rect(p, px, py, 2, 1, mix(color, MIST, 0.22))
    }
  }
}

/** Big split leaves, like a monstera. */
const paintBigLeaf = (p: Pixels, x: number, y: number, size: number, way: 1 | -1, color: Color) => {
  ellipse(p, x, y, size, size * 0.62, color)
  poly(p, [[x + way * size * 0.5, y - size * 0.5], [x + way * size * 1.45, y + size * 0.35], [x + way * size * 0.3, y + size * 0.55]], color)
  line(p, x - way * size * 0.9, y - size * 0.1, x + way * size * 1.2, y + size * 0.25, 1, mix(color, MIST, 0.35))
  for (let i = 0; i < 4; i++) {
    const at = x + way * (i * 0.42 - 0.5) * size
    line(p, at, y + 1, at + way * size * 0.25, y + size * 0.6, 1, INK)
    line(p, at, y - 1, at + way * size * 0.25, y - size * 0.56, 1, INK)
  }
}

const paintMacaw = (out: Pixels, x: number, y: number, way: 1 | -1, t: number, body: Color, wing: Color) => {
  const flap = Math.sin(t * 7)
  poly(out, [[x - way * 5, y], [x - way * 19, y + 4], [x - way * 18, y + 1], [x - way * 5, y - 2]], body)
  line(out, x - way * 8, y + 1, x - way * 17, y + 4, 1, wing)
  poly(out, [[x - 4, y + 1], [x + way * 1 - 5, y - 2 - flap * 11], [x - way * 4, y - 3 - flap * 13], [x + 4, y - 1]], mix(wing, INK, 0.3))
  ellipse(out, x, y, 6, 3, body)
  disc(out, x + way * 6, y - 2, 2, body)
  rect(out, x + way * 6, y - 3, 1, 1, hex('#ffffff'))
  rect(out, x + way * 9 - (way === -1 ? 1 : 0), y - 2, 2, 2, hex('#f3e6cf'))
  poly(out, [[x - 3, y + 1], [x - way * 3 - 4, y - 1 - flap * 13], [x - way * 8, y - 2 - flap * 10], [x + 5, y]], wing)
}

export const createJungle: SceneFactory = (w, h) => {
  const pool = Math.round(h * 0.72)
  const cx = Math.round(w / 2)
  const fall = cx + Math.round(Math.min(w * 0.2, 84))
  const fallW = Math.round(Math.min(44, w * 0.17))
  const lip = Math.round(h * 0.2)

  const sky = createPixels(w, h)
  gradient(sky, 0, pool, ['#8fd6c0', '#b9e8bf', '#e0f3bd', '#f6f5c8'], 14)
  const sunX = cx - Math.round(Math.min(w * 0.12, 46))
  glow(sky, sunX, h * 0.16, 150, 120, hex('#fffbe0'), 0.75)

  const land = createPixels(w, h)
  const rng = createRng(19)
  // Hills covered in treetops, lost in the mist
  const canopy = (base: number, rise: number, seed: number, color: Color, size: number, haze: number) => {
    for (let pass = 0; pass < 3; pass++) {
      for (let x = -size; x < w + size; x += size * 0.9) {
        const y = base - noise(x / 70, 0, seed) * rise + pass * size * 0.9
        const r = size * (0.8 + noise(x, pass, seed + 1) * 0.5)
        ellipse(land, x, y, r * 1.25, r * 0.8, mix(color, hex('#fdfbd0'), pass === 0 ? 0.18 : 0.06))
        ellipse(land, x + 1, y + 2, r * 1.15, r * 0.72, color)
        rect(land, x - r, y + 2, r * 2.4, pool - y, color)
      }
    }
    for (let y = Math.round(base - rise); y < pool; y++) {
      const k = clamp((y - base + rise) / (pool - base + rise)) * haze
      for (let x = 0; x < w; x++) if (land.data[y * w + x] !== 0) land.data[y * w + x] = mix(land.data[y * w + x]!, MIST, Math.floor(k * 8 + dither(x, y)) / 8)
    }
  }
  canopy(h * 0.44, h * 0.2, 3, hex('#8cc9a4'), 11, 0.5)
  canopy(h * 0.55, h * 0.18, 8, hex('#5aa985'), 13, 0.5)

  // ── The temple ──
  const temple = cx - Math.round(Math.min(w * 0.16, 70))
  const steps = 6
  const base = pool + 2
  const tier = 15
  const block = (x0: number, y0: number, bw: number, bh: number) => {
    rect(land, x0, y0, bw, bh, STONE)
    for (let y = y0; y < y0 + bh; y += 5) {
      rect(land, x0, y, bw, 1, STONE_DARK)
      for (let x = x0 + ((y - y0) % 10 === 0 ? 4 : 9); x < x0 + bw; x += 10) rect(land, x, y, 1, 5, STONE_DARK)
    }
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) {
      const k = (x - x0) / bw
      if (k > 0.55 && (k - 0.5) * 1.3 > dither(x, y)) tint(land, x, y, STONE_DARK, 0.5)
      if (noise(x / 7, y / 5, 71) > 0.66) tint(land, x, y, hex('#4f9a5c'), 0.6)
    }
    rect(land, x0 - 1, y0, bw + 2, 2, STONE_LIGHT)
    // Moss hangs from the ledges
    for (let x = x0; x < x0 + bw; x += 2) {
      const length = Math.round(noise(x / 5, y0, 72) * 9 - 3)
      if (length > 0) rect(land, x, y0 + 1, 2, length, hex(x % 4 === 0 ? '#3f8a50' : '#5dab5a'))
    }
  }
  for (let i = 0; i < steps; i++) block(temple - 66 + i * 10, base - tier * (i + 1), 132 - i * 20, tier)
  const crown = base - tier * steps
  block(temple - 15, crown - 24, 31, 24)
  rect(land, temple - 19, crown - 28, 39, 5, STONE)
  rect(land, temple - 19, crown - 28, 39, 1, STONE_LIGHT)
  for (let x = temple - 14; x < temple + 16; x += 6) rect(land, x, crown - 34, 3, 6, STONE)
  rect(land, temple - 5, crown - 16, 11, 16, INK)
  rect(land, temple - 6, crown - 17, 13, 1, STONE_LIGHT)
  // Stairs up the middle
  for (let y = crown; y < base; y += 3) {
    rect(land, temple - 11, y, 23, 2, STONE_LIGHT)
    rect(land, temple - 11, y + 2, 23, 1, STONE_DARK)
  }
  for (const side of [-1, 1]) rect(land, temple + side * 13 - 1, crown, 3, base - crown, STONE)
  // A tree took over one of the corners
  const tree = temple - 46
  line(land, tree, base, tree + 4, base - 62, 5, hex('#5a6a4c'))
  for (const [dx, dy] of [[-16, 2], [-9, 3], [8, 3], [16, 1]] as const) line(land, tree + 2, base - 34, tree + dx, base - dy, 2, hex('#5a6a4c'))
  for (const [dx, dy, r, color] of [[2, -66, 20, '#2f7f58'], [-16, -60, 13, '#2f7f58'], [19, -58, 13, '#2f7f58'], [-2, -74, 14, '#4f9f5e'], [-18, -66, 8, '#4f9f5e'], [15, -65, 8, '#6fb862']] as const) ellipse(land, tree + dx, base + dy, r, r * 0.62, hex(color))

  // ── The cliff ──
  const cliffLeft = fall - Math.round(fallW * 0.5) - 20
  for (let x = Math.max(0, cliffLeft - 20); x < w; x++) {
    const shape = clamp((x - cliffLeft + 16) / 26)
    const top = lip - 10 + (1 - shape) * (h * 0.34) + noise(x / 16, 0, 51) * 10 - clamp((x - fall - fallW) / 80) * 24
    for (let y = Math.max(0, Math.round(top)); y < pool; y++) {
      const crack = noise(x / 5, y / 24, 52)
      const tone = crack > 0.62 ? hex('#6b8a78') : crack < 0.34 ? hex('#2f5650') : hex('#47706a')
      land.data[y * w + x] = noise(x / 12, y / 9, 53) > 0.6 ? hex(y % 3 === 0 ? '#4f9a5c' : '#35784e') : tone
    }
    for (let k = 0; k < 9; k++) if (dither(x, k) > k / 10) rect(land, x, top - 3 + k, 1, 1, hex(k < 3 ? '#7fc46a' : '#4f9a5c'))
  }
  // Bushes around the lip
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const bx = fall + side * (fallW / 2 + 5 + rng() * (side === 1 ? 110 : 16))
    const by = lip - 6 + (side === 1 ? -rng() * 20 : rng() * 24)
    const r = 6 + rng() * 8
    ellipse(land, bx, by, r * 1.3, r * 0.8, hex('#2f7f58'))
    ellipse(land, bx - 1, by - 2, r * 0.9, r * 0.45, hex('#63b062'))
  }
  for (const [dx, tall] of [[-fallW / 2 - 6, 30], [fallW / 2 + 5, 44], [fallW / 2 + 14, 26], [fallW / 2 + 40, 52], [fallW / 2 + 70, 34]] as const) {
    for (let k = 0; k < tall; k++) {
      const x = fall + dx + Math.sin(k * 0.25 + dx) * 1.6
      rect(land, x, lip + k, 2, 1, hex('#3f8a50'))
      if (k % 5 === 0) rect(land, x - 2, lip + k, 5, 2, hex('#63b062'))
    }
  }

  // ── Up close: dark leaves frame the view ──
  const front = createPixels(w, h)
  const darks = ['#0c2e2a', '#123d33', '#185040'].map(hex)
  for (const side of [-1, 1] as const) {
    const edge = side === -1 ? 0 : w - 1
    // A trunk leaning in, and the canopy above
    for (let y = 0; y < h; y++) rect(front, edge - 9 + side * (Math.sin(y / 60) * 5 + (y / h) * 4), y, 19, 1, y % 9 < 2 ? darks[1]! : darks[0]!)
    for (let i = 0; i < 9; i++) ellipse(front, edge - side * i * w * 0.034, 2 + (i % 3) * 2, 24 - i * 1.3, 15 - i * 0.9, darks[i % 2]!)
    paintFern(front, edge, h * 0.86, Math.min(74, w * 0.2), side === -1 ? -1.35 : Math.PI + 1.35, side === -1 ? 0.1 : Math.PI - 0.1, 8, darks)
    paintBigLeaf(front, edge - side * 20, h * 0.93, 17, -side as 1 | -1, darks[2]!)
    paintBigLeaf(front, edge - side * 46, h * 0.99, 15, -side as 1 | -1, darks[1]!)
    for (const [dx, tall] of [[24, 0.34], [38, 0.2], [58, 0.13]] as const) {
      for (let k = 0; k < h * tall; k++) {
        const x = edge - side * dx + Math.sin(k * 0.09 + dx) * 2
        rect(front, x, 8 + k, 1, 1, darks[1]!)
        if (k % 7 === 0) rect(front, x - 2, 8 + k, 5, 2, darks[2]!)
      }
    }
  }
  // The branch where the sloth lives
  const branchY = Math.round(h * 0.25)
  const branchEnd = Math.round(Math.min(w * 0.3, 122))
  const sloth = Math.round(branchEnd * 0.62)
  line(front, 0, branchY - 12, branchEnd * 0.5, branchY - 2, 4, darks[0]!)
  line(front, branchEnd * 0.5, branchY - 2, branchEnd, branchY - 6, 2, darks[0]!)
  for (let i = 0; i < 4; i++) paintBigLeaf(front, branchEnd - 4 - i * 6, branchY - 9 - (i % 2) * 5, 5, 1, darks[1 + (i % 2)]!)

  const paintSloth = (out: Pixels, t: number) => {
    const sway = Math.sin(t * 0.6) * 1.4
    const x = sloth + sway
    const y = branchY + 13
    const fur = hex('#a08a68')
    const dark = hex('#6b5a48')
    for (const dx of [-12, 11]) line(out, sloth + dx, branchY - 2, x + dx * 0.7, y, 4, dark)
    ellipse(out, x, y + 1, 12, 7, fur)
    ellipse(out, x - 1, y + 4, 9, 3, dark)
    for (const dx of [-9, 8]) line(out, sloth + dx, branchY - 3, x + dx * 0.9, y, 4, fur)
    for (const dx of [-10, 7]) for (let i = 0; i < 3; i++) rect(out, sloth + dx + i * 2, branchY - 6, 1, 4, hex('#e8dcc0'))
    const hx = x + 14
    const hy = y + 2 + (Math.sin(t * 0.25) > 0.3 ? 1 : 0)
    disc(out, hx, hy, 6, fur)
    // A mask, sleepy eyes and the smile they are born with
    ellipse(out, hx, hy + 1, 5, 4, hex('#e2cda4'))
    for (const side of [-1, 1]) {
      line(out, hx + side * 2, hy, hx + side * 5, hy + 2, 2, hex('#8a6a4c'))
      rect(out, hx + side * 2, hy, 1, 1, INK)
      rect(out, hx + side * 3, hy + 3, 1, 1, hex('#7a4a38'))
    }
    rect(out, hx - 1, hy + 2, 3, 1, INK)
    rect(out, hx - 2, hy + 4, 5, 1, hex('#7a4a38'))
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      paintFlash(out, lightning(t, storm) * 0.25, hex('#ffffff'), pool)
      overlay(out, land)

      // Water: streaks of different speeds
      for (let x = Math.round(fall - fallW / 2); x < fall + fallW / 2; x++) {
        const side = Math.abs((x - fall) / (fallW / 2))
        const from = lip - 3 + Math.round(side * 3)
        for (let y = from; y < pool; y++) {
          const fallen = (y - from) / (pool - from)
          const streak = noise(x / 2.4, y / 22 - t * 2.1, 61) * 0.65 + noise(x / 5, y / 34 - t * 1.5, 62) * 0.35
          const level = streak - side * side * 0.28 + 0.06
          if (level < 0.2 && side > 0.72) continue
          out.data[y * w + x] = level > 0.56 ? hex('#ffffff') : level > 0.42 ? hex('#d3f2ec') : level > 0.3 ? hex('#9ad8d8') : mix(hex('#5fb0b8'), MIST, fallen * 0.3)
        }
      }
      // Shafts of light between the trees
      for (let i = 0; i < 5; i++) {
        const strength = 0.13 + Math.sin(t * 0.25 + i * 1.7) * 0.05
        for (let y = 0; y < pool; y++) {
          const x0 = Math.round(sunX - 60 + i * 34 + y * (0.25 + i * 0.07))
          for (let x = x0; x < x0 + 9 + y * 0.05; x++) if (1 - y / pool > dither(x, y) * 0.9) tint(out, x, y, hex('#fffbd8'), strength * (1 - weather * 0.8))
        }
      }
      // Macaws cross from time to time
      const span = w + 300
      const fly = (t * 17 + w * 0.5) % span
      for (const [i, body, wing] of [[0, '#e0483c', '#2f6fc0'], [1, '#2f7fd0', '#f3b83c']] as const) {
        const x = fly - 60 - i * 26
        paintMacaw(out, Math.round(x), Math.round(h * 0.3 + Math.sin(x / 40) * 7 + i * 11), 1, t + i * 0.4, hex(body), hex(wing))
      }

      // Pool
      reflect(out, pool, t, hex('#1c5a58'), { near: 0.3, far: 0.85, sway: 1.2 })
      for (let y = pool; y < h; y++) {
        const k = (y - pool) / (h - pool)
        for (let x = 0; x < w; x++) if (Math.sin(y * 1.9 + Math.sin(x / 17 + t * 0.7) * 1.4) > 0.93 && noise(x / 22 - t * 0.2, y, 66) > 0.5) tint(out, x, y, hex('#e6fbe0'), 0.4 * (1 - k))
      }
      // Foam and spray at the foot of the fall
      for (let i = 0; i < 26; i++) {
        const age = (t * 0.35 + i * 0.173) % 1
        const a = (i / 26) * Math.PI
        const r = 3 + ((i * 5) % 4)
        ellipse(out, fall + Math.cos(a) * (fallW * 0.55) * (0.7 + age * 0.5), pool + 1 + Math.sin(a) * 4 * age, r * (1 - age * 0.5), 1.4, mix(hex('#ffffff'), MIST, age))
      }
      for (let y = pool - 34; y < pool + 6; y++) {
        for (let x = Math.round(fall - fallW * 1.5); x < fall + fallW * 1.5; x++) {
          const d = Math.hypot((x - fall) / (fallW * 1.4), (y - pool) / 34)
          if (d < 1 && (1 - d) * noise(x / 13 - t * 0.3, y / 10 + t * 0.55, 67) > 0.16 + dither(x, y) * 0.3) tint(out, x, y, hex('#f4fff0'), 0.5)
        }
      }
      // Lily pads
      for (const [i, [dx, dy]] of ([[-118, 0.34], [-74, 0.2], [-30, 0.46], [26, 0.62], [-150, 0.58], [150, 0.5]] as const).entries()) {
        const x = cx + dx * Math.min(1, w / 400) + Math.sin(t * 0.3 + i) * 1.5
        const y = Math.round(pool + (h - pool) * dy)
        ellipse(out, x, y + 1, 10, 2, hex('#123d33'))
        ellipse(out, x, y, 10, 2, hex('#4f9a5c'))
        rect(out, x - 7, y - 1, 11, 1, hex('#8fce74'))
        rect(out, x + 2, y, 8, 1, hex('#1c5a58'))
        if (i % 3 === 1) {
          ellipse(out, x - 3, y - 3, 4, 2, hex('#f7a8c4'))
          rect(out, x - 4, y - 6, 3, 3, hex('#ffd8e4'))
        }
        if (i === 2) {
          // A frog, breathing
          const puff = Math.sin(t * 2.4) > 0 ? 1 : 0
          ellipse(out, x - 2, y - 3, 4, 2, hex('#c9e85c'))
          rect(out, x + 1, y - 7, 2, 2, hex('#c9e85c'))
          rect(out, x - 3, y - 7, 2, 2, hex('#c9e85c'))
          rect(out, x + 1, y - 7, 1, 1, INK)
          rect(out, x - 2, y - 7, 1, 1, INK)
          rect(out, x - 2, y - 2, 4, 1 + puff, hex('#f4f8c8'))
        }
      }
      paintRain(out, t, weather, hex('#f2fff0'))
      overlay(out, front)
      paintSloth(out, t)
      // Butterflies
      for (let i = 0; i < 3; i++) {
        const x = cx + Math.sin(t * 0.23 + i * 2.2) * w * 0.3
        const y = h * 0.55 + Math.sin(t * 0.61 + i * 1.3) * h * 0.1
        const open = Math.sin(t * 9 + i) > 0 ? 2 : 1
        const color = [hex('#5ab8ff'), hex('#ffb84a'), hex('#ff8fb8')][i]!
        rect(out, x - open, y - 2, open, 3, color)
        rect(out, x + 1, y - 2, open, 3, color)
        rect(out, x, y - 2, 1, 4, LEAF_DARK)
      }
    },
  }
}
