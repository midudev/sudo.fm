/** Desierto: a camper van parked under the Milky Way. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  createStars,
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
  paintStars,
  rect,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { galaxy, GINGER, paintSleepingCat } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const WARM = hex('#ffd08a')

const paintCactus = (p: Pixels, x: number, base: number, height: number, body: Color, rim: Color) => {
  const thick = Math.max(3, Math.round(height / 7))
  const limb = (lx: number, top: number, bottom: number, size: number) => {
    rect(p, lx - size / 2 + 1, top, size - 2, 1, body)
    rect(p, lx - size / 2, top + 1, size, bottom - top - 1, body)
    rect(p, lx - size / 2, top + 1, 1, bottom - top - 2, rim)
  }
  limb(x, base - height, base, thick)
  const arm = Math.max(2, thick - 1)
  rect(p, x - thick * 1.7, base - height * 0.42, thick * 1.7, arm, body)
  limb(x - thick * 1.7, base - height * 0.74, base - height * 0.42 + arm, arm)
  rect(p, x, base - height * 0.54, thick * 1.6, arm, body)
  limb(x + thick * 1.6, base - height * 0.9, base - height * 0.54 + arm, arm)
}

/** Flat-topped rock with lit ledges on the side where the sun went down. */
const paintMesa = (p: Pixels, x: number, base: number, width: number, height: number, color: Color, lit: Color) => {
  for (let y = 0; y < height; y++) {
    const k = y / height
    const grow = k < 0.45 ? k * width * 0.05 : width * 0.0225 + (k - 0.45) ** 1.5 * width * 0.9
    const left = x - width / 2 - grow - noise(y / 4, 0, width) * 3
    const right = x + width / 2 + grow + noise(y / 5, 3, width) * 3
    rect(p, left, base - height + y, right - left, 1, color)
    const shine = (right - left) * (0.16 + noise(y / 3, 9, width) * 0.1)
    for (let i = 0; i < shine; i++) if (dither(left + i, base - height + y) > i / shine) tint(p, left + i, base - height + y, lit, 0.5)
  }
}

export const createDesert: SceneFactory = (w, h) => {
  const ground = Math.round(h * 0.74)
  const vx = Math.round(w * 0.5 - Math.min(w * 0.1, 34))

  const back = createPixels(w, h)
  gradient(back, 0, ground, ['#070a22', '#10143a', '#241f56', '#4d2f6c', '#93497a', '#d8726a', '#f5a966'], 24)
  galaxy(back, Math.round(ground * 0.82), 64, hex('#9a86d8'), hex('#fff2e2'))
  paintMesa(back, w * 0.13, ground, 44, 40, hex('#7a3f6b'), hex('#d8736b'))
  paintMesa(back, w * 0.84, ground, 74, 53, hex('#6a3763'), hex('#cf6a68'))
  paintMesa(back, w * 0.84 - 62, ground, 17, 34, hex('#7a3f6b'), hex('#d8736b'))
  terrain(back, (x) => ground - 2 - noise(x / 40, 0, 6) * 8, h, hex('#4b2850'))
  const sand = ['#6b3a50', '#4f2b46', '#38203a', '#23152b', '#150d1e', '#0e0916'].map(hex)
  for (let y = ground; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = ((y - ground) / (h - ground)) * 5.4 + (noise(x / 24, y / 3, 7) - 0.5) * 0.9
      back.data[y * w + x] = sand[clamp(Math.floor(k + dither(x, y)), 0, 5)]!
    }
  }
  const stars = createStars(w, Math.round(ground * 0.75), 71, 1.3)

  const land = createPixels(w, h)
  const CACTUS = hex('#2c1f3c')
  const RIM = hex('#b9566a')
  paintCactus(land, Math.round(vx - Math.min(w * 0.33, 112)), ground + 7, 46, CACTUS, RIM)
  paintCactus(land, Math.round(vx - Math.min(w * 0.42, 148)), ground + 1, 21, hex('#3a2647'), RIM)
  paintCactus(land, Math.round(vx + Math.min(w * 0.55, 196)), ground + 4, 31, CACTUS, RIM)
  const rng = createRng(31)
  for (let i = 0; i < w / 17; i++) {
    const x = rng() * w
    const y = ground + 6 + rng() * 26
    for (let j = -3; j <= 3; j++) line(land, x, y, x + j * 1.5, y - 5 + Math.abs(j), 1, mix(CACTUS, hex('#120b1a'), (y - ground) / 34))
  }

  // ── The van ──
  const base = ground + 13
  const left = vx - 52
  const CREAM = hex('#f0dfc0')
  const CREAM_DARK = hex('#b08f8c')
  const TEAL = hex('#2f8a8c')
  const TEAL_DARK = hex('#1c5a6b')
  const INK = hex('#1c1226')
  ellipse(land, vx + 1, base + 1, 58, 3, hex('#1a1022'))
  poly(land, [[left + 5, base - 53], [left + 92, base - 53], [left + 100, base - 48], [left + 105, base - 28], [left + 105, base - 8], [left, base - 8], [left, base - 46]], CREAM)
  rect(land, left, base - 27, 106, 19, TEAL)
  rect(land, left, base - 14, 106, 6, TEAL_DARK)
  rect(land, left, base - 28, 106, 1, hex('#fff6de'))
  rect(land, left, base - 46, 2, 38, CREAM_DARK)
  rect(land, left + 7, base - 54, 86, 1, hex('#fff6de'))
  rect(land, left, base - 9, 108, 2, hex('#c9c2c6'))
  // Windows: somebody left the light on
  const pane = (x: number, width: number) => {
    rect(land, x - 1, base - 46, width + 2, 15, INK)
    rect(land, x, base - 45, width, 13, WARM)
    rect(land, x, base - 45, width, 3, hex('#ffe9bd'))
    rect(land, x, base - 45, 4, 13, hex('#d9705a'))
    rect(land, x + width - 4, base - 45, 4, 13, hex('#d9705a'))
    rect(land, x + 1, base - 45, 1, 13, hex('#a94a4c'))
    rect(land, x + width - 2, base - 45, 1, 13, hex('#a94a4c'))
  }
  pane(left + 8, 24)
  rect(land, left + 15, base - 36, 4, 4, hex('#7b4a3c'))
  rect(land, left + 16, base - 39, 2, 3, hex('#4f8a5a'))
  // Sliding door, open
  rect(land, left + 37, base - 48, 27, 39, INK)
  rect(land, left + 39, base - 46, 23, 36, hex('#f2b56c'))
  rect(land, left + 39, base - 46, 23, 9, hex('#ffe1a6'))
  rect(land, left + 39, base - 22, 23, 12, hex('#a5563f'))
  rect(land, left + 39, base - 23, 23, 2, hex('#d98a5c'))
  rect(land, left + 42, base - 29, 9, 6, hex('#4f6fa0'))
  rect(land, left + 53, base - 27, 7, 4, hex('#e8d9c0'))
  poly(land, [[left + 73, base - 46], [left + 92, base - 46], [left + 98, base - 31], [left + 73, base - 31]], INK)
  poly(land, [[left + 75, base - 44], [left + 91, base - 44], [left + 95, base - 33], [left + 75, base - 33]], hex('#54446e'))
  line(land, left + 80, base - 34, left + 86, base - 44, 1, hex('#8a78a0'))
  rect(land, left + 68, base - 30, 1, 20, TEAL_DARK)
  rect(land, left + 71, base - 24, 5, 1, CREAM)
  rect(land, left + 102, base - 24, 4, 5, hex('#ffe9bd'))
  for (const wx of [left + 21, left + 86]) {
    disc(land, wx, base - 7, 10, TEAL_DARK)
    disc(land, wx, base - 6, 8, INK)
    disc(land, wx, base - 6, 4, hex('#c9c2c6'))
    disc(land, wx, base - 6, 2, hex('#6d6474'))
  }
  // Roof rack with a rolled mat
  rect(land, left + 12, base - 57, 74, 1, INK)
  for (const x of [14, 36, 60, 84]) rect(land, left + x, base - 57, 1, 4, INK)
  rect(land, left + 60, base - 62, 22, 5, hex('#c9584c'))
  rect(land, left + 60, base - 62, 22, 1, hex('#ee8a68'))
  rect(land, left + 65, base - 62, 1, 5, INK)
  rect(land, left + 76, base - 62, 1, 5, INK)

  // A folding chair and a rug in front of the door
  ellipse(land, left + 53, base + 9, 30, 3, hex('#8c3f4c'))
  ellipse(land, left + 53, base + 9, 24, 2, hex('#c9785a'))
  const sx = left + 124
  line(land, sx - 7, base + 8, sx + 7, base - 4, 1, hex('#b8a7a8'))
  line(land, sx + 7, base + 8, sx - 7, base - 4, 1, hex('#b8a7a8'))
  rect(land, sx - 8, base - 5, 15, 2, hex('#d9963f'))
  poly(land, [[sx + 6, base - 5], [sx + 11, base - 21], [sx + 13, base - 21], [sx + 9, base - 4]], hex('#d9963f'))

  // String lights from the roof to a pole
  const poleX = left + 158
  rect(land, poleX, base - 49, 2, 57, INK)
  const bulbs: [number, number][] = []
  const hang = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    const count = Math.round((x1 - x0) / 10)
    for (let i = 0; i <= x1 - x0; i++) {
      const k = i / (x1 - x0)
      rect(land, x0 + i, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag, 1, 1, INK)
    }
    for (let i = 1; i < count; i++) {
      const k = i / count
      bulbs.push([Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag) + 1])
    }
  }
  hang(left + 92, base - 54, poleX, base - 48, 13)
  glow(land, left + 50, base + 6, 62, 15, WARM, 0.5, base - 1)
  const pool = bakeGlow(w, h, left + 122, base + 7, 52, 12, base - 3)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, hex('#fff4e6'))
      const meteor = (t + 5) % 17
      if (meteor < 0.9) {
        const run = Math.floor((t + 5) / 17) % 3
        for (let i = 0; i < 20; i++) {
          tint(out, w * (0.3 + run * 0.2) + meteor * 110 - i * 1.7, h * (0.08 + run * 0.05) + meteor * 44 - i * 0.68, hex('#ffffff'), (1 - i / 20) * (1 - meteor / 0.9))
        }
      }
      paintFlash(out, lightning(t, storm) * 0.26, hex('#efe2ff'), ground)
      overlay(out, land)
      pool(out, WARM, 0.34 + Math.sin(t * 0.7) * 0.03)
      bulbs.forEach(([x, y], i) => {
        const level = 0.8 + Math.sin(t * 0.8 + i * 2.1) * 0.2
        glow(out, x, y + 1, 8, 8, WARM, 0.34 * level)
        rect(out, x, y, 2, 3, mix(hex('#d9853f'), hex('#fff0c4'), level))
      })
      paintSleepingCat(out, left + 36, base - 57, 0.56, t, GINGER, -1)
      paintRain(out, t, Math.max(rain, storm), hex('#e8d6ee'))
    },
  }
}
