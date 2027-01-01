/** Termas: capybaras soaking in a hot spring while it snows. */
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
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { lantern, pine } from './props.ts'
import { ellipse, inEllipse, poly, stamp } from './shapes.ts'

const FUR = hex('#b0794a')
const FUR_LIGHT = hex('#d9a76e')
const FUR_DARK = hex('#7d5038')
const MUZZLE = hex('#c8925e')
const CREAM = hex('#ecd0a0')
const NOSE = hex('#553029')
const EAR = hex('#6e4132')
const BLUSH = hex('#e58a6a')
const INK = hex('#2a1a20')
const SNOW = hex('#e9f2fb')
const YUZU = hex('#f4b63f')
const WARM = hex('#ffc678')

const paintYuzu = (out: Pixels, x: number, y: number, r: number) => {
  disc(out, x, y, r, YUZU)
  rect(out, x - r + 1, y - 1, 1, 2, hex('#ffdf8a'))
  rect(out, x, y - r - 1, 2, 1, hex('#4f8a4f'))
}

/** An ellipse with square shoulders: capybaras are made of these. */
const inBlock = (u: number, v: number, cx: number, cy: number, rx: number, ry: number): boolean =>
  Math.abs((u - cx) / rx) ** 3.4 + Math.abs((v - cy) / ry) ** 3.4 <= 1

/** An eye closed with pleasure: a small arc that hangs down. */
const inClosedEye = (u: number, v: number, cx: number, cy: number, half: number): boolean => {
  const k = (u - cx) / half
  return Math.abs(k) <= 1 && Math.abs(v - cy - (1 - k * k) * half * 0.62) < 0.52
}

/** From the side, soaking up to the neck. The waterline is y. */
const paintCapybara = (out: Pixels, x: number, y: number, scale: number, t: number, facing: 1 | -1) => {
  const twitch = t % 9 < 0.3 ? 0.7 : 0
  stamp(out, x, y, scale, [-26, -23, 25, 0], (flip, v) => {
    const u = flip * facing
    if (v > -0.2) return null
    // Small round ears, far back
    if (inEllipse(u, v, 3.6, -18.6 - twitch, 2.3, 2.3)) return inEllipse(u, v, 4, -18.2 - twitch, 1.1, 1.2) ? EAR : FUR
    const muzzle = inBlock(u, v, 14.6, -9.4, 7.4, 6.4)
    if (muzzle || inEllipse(u, v, 6.6, -11.4, 7.6, 7)) {
      // Nose: a dark pad on the corner, with its nostril
      if (inEllipse(u, v, 21, -13, 2.5, 2.3)) return u > 20.2 && u < 21.6 && v > -13.2 && v < -12 ? INK : NOSE
      if (inClosedEye(u, v, 10.6, -14, 2)) return INK
      // The mouth goes back and turns up at the end
      if (u > 14.4 && Math.abs(v + 6.4 + Math.max(0, 17 - u) * 0.55) < 0.5) return NOSE
      if (inEllipse(u, v, 11.6, -9.6, 1.9, 1.2)) return BLUSH
      if (u > 15 && v > -6.2) return CREAM
      if (inBlock(u, v, 17.4, -8.8, 4.4, 5.2)) return MUZZLE
      const top = inEllipse(u, v, 6.6, -9.9, 7.6, 7) || inBlock(u, v, 14.6, -8, 7.4, 6.4)
      return top ? FUR : FUR_LIGHT
    }
    if (!inEllipse(u, v, -7.5, 0, 17.5, 11.6)) return null
    const back = -11.6 * Math.sqrt(Math.max(0, 1 - ((u + 7.5) / 17.5) ** 2))
    if (v < back + 1.5) return FUR_LIGHT
    return v > -2 || ((u * 3 + v * 2) % 7 + 7) % 7 < 0.9 ? FUR_DARK : FUR
  })
}

/** Face to face, as happy as it gets. */
const paintCapybaraFront = (out: Pixels, x: number, y: number, scale: number, t: number) => {
  const twitch = (t + 4) % 11 < 0.3 ? 0.7 : 0
  stamp(out, x, y, scale, [-15, -23, 15, 0], (u, v) => {
    if (v > -0.2) return null
    const side = Math.abs(u)
    const head = inEllipse(u, v, 0, -14.2, 6.9, 6.2) || inBlock(u, v, 0, -7.6, 8.4, 7.4)
    if (!head && inEllipse(side, v, 6.2, -19 - (u > 0 ? twitch : 0), 1.9, 2.1)) return inEllipse(side, v, 6.4, -18.7 - (u > 0 ? twitch : 0), 0.9, 1.1) ? EAR : FUR
    if (head) {
      // The nose is wide, like a heart
      if (inBlock(u, v, 0, -11.6, 4.3, 1.9) || (side < 1.5 && v > -11 && v < -8.6)) return side > 1.7 && side < 3.1 && v > -11.9 && v < -10.8 ? INK : NOSE
      if (inClosedEye(side, v, 5.2, -15.4, 1.7)) return INK
      // And under it, a smile
      if (side < 0.45 && v >= -8.8 && v < -6.2) return NOSE
      if (side < 3.6 && Math.abs(v + 6.3 - Math.sin((side / 3.6) * Math.PI) * 1.15) < 0.52) return NOSE
      if (inEllipse(side, v, 6.7, -11.6, 1.4, 1)) return BLUSH
      if (side < 2.4 && v > -5 && v < -2.8) return CREAM
      if (inBlock(u, v, 0, -8, 6.2, 6)) return MUZZLE
      return inEllipse(u, v, 0, -12.7, 6.9, 6.2) || v > -13 ? FUR : FUR_LIGHT
    }
    return inEllipse(u, v, 0, 0, 13.5, 6.4) ? (v < -4.8 ? FUR_LIGHT : v < -3 ? FUR : FUR_DARK) : null
  })
}

export const createOnsen: SceneFactory = (w, h) => {
  const size = Math.min(w, h)
  const water = Math.round(h * 0.6)
  const cx = Math.round(w * 0.5)

  const back = createPixels(w, h)
  gradient(back, 0, water, ['#0d1430', '#1a2450', '#2f3a74', '#565a96', '#8a7fae'], 18)
  const moonX = Math.round(w * 0.5 + Math.min(w * 0.3, 128))
  const moonY = Math.round(water - size * 0.44)
  glow(back, moonX, moonY, 66, 60, hex('#d9e2ff'), 0.34)
  disc(back, moonX, moonY, 11, hex('#f4f2ff'))
  disc(back, moonX - 3, moonY - 2, 2, hex('#dcdcf2'))
  disc(back, moonX + 4, moonY + 4, 1, hex('#dcdcf2'))
  const stars = createStars(w, Math.round(water * 0.6), 93, 0.9).filter((s) => Math.hypot(s.x - moonX, s.y - moonY) > 15)

  const land = createPixels(w, h)
  // Snowy mountains and woods
  const ridge = (x: number) => water - 22 - noise(x / 70, 0, 8) * size * 0.3 - noise(x / 17, 0, 9) * 9
  terrain(land, ridge, water, (x, y, top) => {
    const side = x + (y - top) * 0.5
    const lit = ridge(side - 4) > ridge(side + 4)
    return mix(lit ? hex('#aab6de') : hex('#6a74ac'), hex('#4f5a92'), Math.floor(clamp((y - top) / 44) * 6 + dither(x, y)) / 7)
  })
  const rng = createRng(19)
  for (let x = -4; x < w + 6; x += 7 + Math.floor(rng() * 9)) pine(land, x, water - 3, 22 + Math.round(rng() * 26), hex('#1b2750'), hex('#9fb0dc'))
  terrain(land, (x) => water - 7 - noise(x / 30, 0, 22) * 8, water + 4, (x, y, top) => (y < top + 3 ? SNOW : dither(x, y) > 0.5 ? hex('#b3c3e6') : hex('#94a6d4')))

  // The bath house
  const hx = Math.round(cx - Math.min(w * 0.33, 138))
  const base = water - 4
  rect(land, hx - 34, base - 31, 69, 31, hex('#4a2f35'))
  rect(land, hx - 34, base - 31, 69, 2, hex('#2c1c26'))
  for (let x = -34; x <= 34; x += 17) rect(land, hx + x, base - 31, 2, 31, hex('#2c1c26'))
  for (const dx of [-31, 3]) {
    rect(land, hx + dx, base - 26, 13, 19, hex('#ffd792'))
    rect(land, hx + dx + 6, base - 26, 1, 19, hex('#b5713f'))
    for (let y = 5; y < 19; y += 6) rect(land, hx + dx, base - 26 + y, 13, 1, hex('#b5713f'))
  }
  rect(land, hx - 14, base - 26, 14, 26, hex('#ffc26b'))
  for (let i = 0; i < 3; i++) rect(land, hx - 14 + i * 5, base - 26, 4, 10, hex('#3f5a9a'))
  rect(land, hx + 20, base - 26, 13, 26, hex('#38232b'))
  poly(land, [[hx - 48, base - 29], [hx - 32, base - 46], [hx + 33, base - 46], [hx + 49, base - 29]], SNOW)
  poly(land, [[hx - 48, base - 29], [hx - 44, base - 33], [hx + 45, base - 33], [hx + 49, base - 29]], hex('#b3c3e6'))
  rect(land, hx - 49, base - 29, 99, 2, hex('#2c1c26'))
  rect(land, hx - 24, base - 50, 49, 5, SNOW)
  glow(land, hx - 8, base - 12, 62, 40, WARM, 0.32, 0, water + 4)

  // Hot water, from turquoise to the dark
  const pool = createPixels(w, h)
  gradient(pool, water, h, ['#7fd6cc', '#3fa3ab', '#22707f', '#123f56', '#0a2036', '#060f20'], 20)
  glow(pool, hx, water + 4, 60, 24, WARM, 0.4, water)
  const rocks = createPixels(w, h)
  for (let x = -6; x < w + 10; ) {
    const r = 7 + Math.floor(rng() * 9)
    const y = water + 1
    ellipse(rocks, x + r, y, r, r * 0.52, hex('#3a3f5e'))
    ellipse(rocks, x + r, y - r * 0.16, r * 0.86, r * 0.34, hex('#5d6488'))
    ellipse(rocks, x + r - 1, y - r * 0.32, r * 0.74, r * 0.24, SNOW)
    for (let i = -r; i < r; i++) if (dither(x + i, y) > 0.4) dot(rocks, x + r + i, y + r * 0.5, hex('#1d2f4a'))
    x += Math.round(r * 1.7)
  }
  // A stone lantern on the right bank
  const sx = Math.round(cx + Math.min(w * 0.38, 168))
  rect(rocks, sx - 4, water - 15, 9, 14, hex('#5d6488'))
  rect(rocks, sx - 4, water - 15, 2, 14, hex('#8188aa'))
  rect(rocks, sx - 9, water - 18, 19, 3, hex('#5d6488'))
  lantern(rocks, sx - 5, water - 28, 11, 10, WARM, 30)
  rect(rocks, sx, water - 28, 1, 10, hex('#5d6488'))
  poly(rocks, [[sx - 13, water - 28], [sx - 5, water - 35], [sx + 6, water - 35], [sx + 14, water - 28]], hex('#5d6488'))
  poly(rocks, [[sx - 12, water - 30], [sx - 5, water - 36], [sx + 6, water - 36], [sx + 13, water - 30]], SNOW)
  rect(rocks, sx - 1, water - 39, 3, 3, SNOW)
  const lampOnWater = bakeGlow(w, h, sx, water + 8, 44, 18, water + 5)

  const flakes = Array.from({ length: Math.round((w * h) / 900) }, () => ({ x: rng(), y: rng(), speed: 7 + rng() * 11, phase: rng() * 6.3, near: rng() < 0.25 }))
  const gap = Math.min(92, w * 0.3)
  const line1 = Math.round(water + (h - water) * 0.34)
  const bathers = [
    { x: cx - gap * 0.95, y: line1 - 4, scale: 1.45, kind: 1 as const, fruit: 0 },
    { x: cx + gap * 0.08, y: line1 + 12, scale: 1.9, kind: 0 as const, fruit: 5 },
    { x: cx + gap * 1.12, y: line1 - 3, scale: 1.45, kind: -1 as const, fruit: 4 },
  ]

  const ripple = (out: Pixels, x: number, y: number, rx: number, t: number) => {
    for (let ring = 0; ring < 2; ring++) {
      const grow = ((t * 0.22 + ring * 0.5) % 1) * 9
      for (let a = 0; a < Math.PI; a += 0.05) {
        tint(out, x + Math.cos(a) * (rx + grow), y + Math.sin(a) * (3 + grow * 0.35), hex('#d9fff4'), 0.4 * (1 - grow / 9))
      }
    }
    for (let dx = -rx; dx <= rx; dx++) tint(out, x + dx, y, hex('#d9fff4'), 0.55)
  }

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, hex('#eef2ff'))
      paintFlash(out, lightning(t, storm) * 0.24, hex('#e6ecff'), water)
      overlay(out, land)
      overlay(out, pool)
      // The surface moves slowly under the steam
      for (let row = 0; row < 12; row++) {
        const k = row / 12
        const y = water + 5 + k ** 1.4 * (h - water)
        for (let x = 0; x < w; x++) {
          const n = noise(x / (10 + k * 26) + t * 0.16 * (row % 2 === 0 ? 1 : -1) + row * 4.3, row, 51)
          if (n > 0.64) tint(out, x, y + Math.sin(x / 15 + t * 0.6 + row), hex('#c9fff0'), 0.22 * (1 - k))
        }
      }
      overlay(out, rocks)
      lampOnWater(out, WARM, 0.34 + Math.sin(t * 1.1) * 0.03)

      for (const [i, { x, y, scale, kind, fruit }] of bathers.entries()) {
        const bob = Math.round(Math.sin(t * 0.7 + i * 2.1) * 0.9)
        const px = Math.round(x)
        if (kind === 0) paintCapybaraFront(out, px, y + bob, scale, t)
        else paintCapybara(out, px, y + bob, scale, t + i * 4, kind)
        // Nothing disturbs the fruit on its head
        if (fruit > 0) paintYuzu(out, px + kind * 8 * scale, Math.round(y + bob - (kind === 0 ? 20.2 : 18.2) * scale) - fruit + 2, fruit - 1)
        // Below the waterline only a shadow is left
        for (let dy = 1; dy < 7; dy++) {
          for (let dx = -20 * scale; dx < 20 * scale; dx++) if (dither(px + dx, y + dy) > 0.35 + dy * 0.09) tint(out, px + dx * (1 - dy * 0.06), y + bob + dy, hex('#5a4038'), 0.4)
        }
        ripple(out, px, y + bob, Math.round((kind === 0 ? 14 : 25) * scale), t + i * 1.7)
      }
      for (let i = 0; i < 6; i++) {
        const x = cx + (i - 2.6) * gap * 0.62 + Math.sin(t * 0.13 + i * 2) * 5
        const y = line1 + 17 + ((i * 37) % 19) + Math.sin(t * 0.8 + i * 1.3) * 0.8
        for (let dx = -4; dx <= 4; dx++) tint(out, x + dx, y + 3, hex('#d9fff4'), 0.35)
        paintYuzu(out, Math.round(x), Math.round(y), 2 + (i % 2))
      }

      // Steam rolls off the water
      for (let i = 0; i < 13; i++) {
        const age = (t * 0.055 + i * 0.077) % 1
        const x = ((i * 71.3) % (w + 40)) - 20 + Math.sin(t * 0.17 + i) * 10 + age * 12
        const y = water + 30 - age * size * 0.42
        const rx = 13 + age * 25
        const ry = 5 + age * 9
        const strength = Math.sin(age * Math.PI) * 0.34
        for (let dy = -ry; dy <= ry; dy++) {
          for (let dx = -rx; dx <= rx; dx++) {
            const d = (dx / rx) ** 2 + (dy / ry) ** 2
            if (d >= 1) continue
            // Few levels, so it reads as a soft cloud and not as a pattern of dots
            const level = Math.floor((1 - d) * 5 + dither(x + dx, y + dy) * 0.9) / 5
            if (level > 0) tint(out, x + dx, y + dy, hex('#eef6ff'), level * strength)
          }
        }
      }
      if (rain > 0 || storm > 0) paintRain(out, t, Math.max(rain, storm), SNOW)
      else {
        for (const { x, y, speed, phase, near } of flakes) {
          const fy = (y * h + t * speed) % h
          const fx = (x * w + Math.sin(t * 0.5 + phase) * 7 + t * 2) % w
          tint(out, fx, fy, SNOW, near ? 0.9 : 0.5)
          if (near) tint(out, fx + 1, fy, SNOW, 0.5)
        }
      }
    },
  }
}
