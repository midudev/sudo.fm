/** Tren: a night train crossing a viaduct as the valley wakes up. */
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
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'

const TRAIN = hex('#1c1739')
const TRAIN_ROOF = hex('#4d4273')
const TRAIN_WINDOW = hex('#ffd894')
const STONE = hex('#372f5c')
const STONE_LIGHT = hex('#6d5c8c')
const STONE_SHADE = hex('#2a2349')
const MIST = hex('#d59a9f')

const COACH = 48
const COACHES = 5
const TRAIN_LENGTH = COACHES * (COACH + 2) + 34

const paintTrain = (out: Pixels, x: number, rail: number) => {
  const y = rail - 14
  // Locomotive, leading to the left
  for (let i = 0; i < 12; i++) rect(out, x + Math.max(0, 7 - i), y + i, 32 - Math.max(0, 7 - i), 1, TRAIN)
  rect(out, x + 8, y, 24, 1, TRAIN_ROOF)
  rect(out, x + 6, y + 3, 6, 4, TRAIN_WINDOW)
  rect(out, x + 1, y + 9, 2, 1, hex('#fff6d8'))
  rect(out, x + 3, y + 12, 27, 1, STONE_SHADE)
  for (let c = 0; c < COACHES; c++) {
    const cx = x + 34 + c * (COACH + 2)
    rect(out, cx, y, COACH, 12, TRAIN)
    rect(out, cx + 1, y, COACH - 2, 1, TRAIN_ROOF)
    rect(out, cx - 2, y + 7, 2, 3, TRAIN)
    for (let i = 0; i < 5; i++) rect(out, cx + 4 + i * 9, y + 3, 5, 4, TRAIN_WINDOW)
    rect(out, cx + 3, y + 12, 9, 1, STONE_SHADE)
    rect(out, cx + COACH - 12, y + 12, 9, 1, STONE_SHADE)
  }
}

export const createTrain: SceneFactory = (w, h) => {
  const deck = Math.round(h * 0.56)
  const mistY = Math.round(h * 0.76)

  const sky = createPixels(w, h)
  gradient(sky, 0, mistY, ['#1b2150', '#34346f', '#5d4b88', '#96658f', '#cf8792', '#f3b296', '#fbd3a4'], 20)
  const sunX = Math.round(w * 0.7)
  const sunY = Math.round(h * 0.47)
  glow(sky, sunX, sunY, 92, 74, hex('#ffe2b0'), 0.6)
  disc(sky, sunX, sunY, 13, hex('#fff1cf'))

  const land = createPixels(w, h)
  const ridge = (base: number, height: number, scale: number, seed: number, color: Color, haze: number) => {
    const topAt = (x: number) =>
      base - height * (noise(x / scale, 0, seed) * 0.72 + noise((x * 2.7) / scale, 1, seed) * 0.28) - noise(x / 4, 2, seed) * 2.5
    terrain(land, topAt, h, (x, y, top) => {
      const k = clamp((y - top) / (mistY - top)) * haze
      return mix(color, MIST, Math.floor(k * 9 + dither(x, y)) / 9)
    })
  }
  ridge(h * 0.56, h * 0.18, 74, 4, hex('#a8749a'), 0.75)
  ridge(h * 0.64, h * 0.2, 58, 15, hex('#7c5a8b'), 0.85)
  ridge(h * 0.71, h * 0.13, 44, 9, hex('#58467a'), 0.95)

  // Viaduct
  const span = 46
  const pier = 9
  const arch = (span - pier) / 2
  const offset = Math.round(w / 2 - span / 2) % span
  for (let x = 0; x < w; x++) {
    const local = (((x - offset) % span) + span) % span
    const inPier = local < pier
    const fromCenter = local - pier - arch + 0.5
    const spring = deck + 7 + arch * 0.9
    const archTop = spring - Math.sqrt(Math.max(0, arch * arch - fromCenter * fromCenter)) * 0.9
    for (let y = deck; y < h; y++) {
      if (!inPier && y >= archTop) continue
      const shade = inPier && local > pier - 4 ? STONE_SHADE : inPier && local === 0 ? STONE_LIGHT : STONE
      const haze = Math.floor(clamp((y - deck - 20) / (mistY - deck - 12)) * 8 + dither(x, y)) / 8
      land.data[y * w + x] = mix(shade, MIST, haze * 0.72)
    }
  }
  rect(land, 0, deck - 1, w, 2, STONE_LIGHT)
  rect(land, 0, deck + 4, w, 1, STONE_SHADE)
  glow(land, w * 0.5, mistY - 4, w * 0.8, 30, hex('#f0b9a6'), 0.5)

  // Dark hillside in the foreground
  const rng = createRng(8)
  const hill = (x: number) => mistY + 6 + (noise(x / 70, 0, 22) - 0.5) * 20
  const near = hex('#1a1538')
  for (let x = -3; x < w + 4; x += 4 + Math.floor(rng() * 6)) {
    const height = 9 + rng() * 15
    const top = hill(x) - height
    for (let y = 0; y < height + 6; y++) {
      const half = Math.round((y / height) * height * 0.2 + ((y % 5) / 5) * 1.4)
      rect(land, x - half, top + y, half * 2 + 1, 1, near)
    }
  }
  terrain(land, hill, h, (x, y, top) => mix(near, hex('#0e0b22'), Math.floor(clamp((y - top) / 44) * 6 + dither(x, y)) / 6))

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#e6dcff'), mistY)
      overlay(out, land)
      const loop = w + TRAIN_LENGTH + 60
      const x = w - ((t * 15 + w * 0.82) % loop)
      paintTrain(out, Math.round(x), deck - 1)
      paintRain(out, t, Math.max(rain, storm), hex('#e6d5ec'))
    },
  }
}
