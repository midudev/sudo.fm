/** Cabaña: smoke from a chimney in a snowy clearing. */
import {
  clamp,
  createPixels,
  createRng,
  createStars,
  dither,
  glow,
  gradient,
  hex,
  lightning,
  noise,
  overlay,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  terrain,
  tint,
  type Color,
  type SceneFactory,
} from './pixels.ts'
import { pine } from './props.ts'

const SNOW = hex('#dfe9f7')
const SNOW_SHADE = hex('#9fb6d6')
const LOG = hex('#4a3038')
const LOG_LINE = hex('#35222b')
const LIGHT = hex('#ffcb7d')

const FLAKES = (() => {
  const rng = createRng(90)
  return Array.from({ length: 150 }, () => ({ x: rng(), y: rng(), speed: 7 + rng() * 9, phase: rng() * 6, near: rng() < 0.2 }))
})()

export const createCabin: SceneFactory = (w, h) => {
  const ground = Math.round(h * 0.66)
  const cx = Math.round(w * 0.54)

  const sky = createPixels(w, h)
  gradient(sky, 0, ground, ['#0a1230', '#122148', '#1f3767', '#37568a', '#6384b0'], 15)

  const land = createPixels(w, h)
  // Two mountains: lit from the left, snow above a ragged line
  const mountain = (px: number, peak: number, slope: number, lit: Color, shade: Color, rock: Color, seed: number) => {
    const topAt = (x: number) => peak + Math.abs(x - px) * slope + (noise(x / 9, 0, seed) - 0.5) * 11
    terrain(land, topAt, ground + 8, (x, y) => {
      const fold = px + (noise(y / 10, 1, seed) - 0.5) * 26 + (y - peak) * 0.16
      const snowLine = peak + 30 + noise(x / 6, 2, seed) * 30
      if (y > snowLine) return rock
      return x < fold ? lit : shade
    })
  }
  const range = ground - Math.round(h * 0.26)
  mountain(Math.round(w * 0.2), range + 26, 0.62, hex('#7f9dc6'), hex('#4b6a9a'), hex('#3a5584'), 3)
  mountain(Math.round(w * 0.9), range + 14, 0.58, hex('#7f9dc6'), hex('#4b6a9a'), hex('#3a5584'), 8)
  mountain(Math.round(w * 0.47), range - 14, 0.66, hex('#a9c1e0'), hex('#5f7fae'), hex('#426092'), 5)

  // Forest, back to front
  const rng = createRng(14)
  for (let x = -4; x < w + 6; x += 6 + Math.floor(rng() * 5)) {
    pine(land, x, ground + 4, 24 + Math.round(rng() * 20), hex('#223c68'), null)
  }
  for (let x = -6; x < w + 8; x += 11 + Math.floor(rng() * 9)) {
    const height = 38 + Math.round(rng() * 24)
    if (Math.abs(x - cx) > 46) pine(land, x, ground + 6, height, hex('#14284d'), hex('#52709f'))
  }

  // Snowfield falling into shadow
  const snowTop = (x: number) => ground + 3 + (noise(x / 46, 0, 31) - 0.5) * 9
  const ramp = ['#c3d4ec', '#9db5d8', '#7390bd', '#4a6799', '#2b4473', '#182b52', '#0e1b3a', '#0b1530'].map(hex)
  terrain(land, snowTop, h, (x, y, top) => {
    const k = clamp((y - top) / (h - ground - 6)) * (ramp.length - 1) * 1.12
    const wave = k + (noise(x / 40, y / 7, 6) - 0.5) * 0.9 + (dither(x, y) - 0.5) * 0.9
    return ramp[clamp(Math.round(wave), 0, ramp.length - 1)]!
  })

  // Cabin
  const base = ground + 13
  const wall = 20
  const half = 25
  glow(land, cx, base + 6, 84, 24, LIGHT, 0.5, ground)
  rect(land, cx - half, base - wall, half * 2 + 1, wall, LOG)
  for (let y = base - wall + 3; y < base; y += 4) rect(land, cx - half, y, half * 2 + 1, 1, LOG_LINE)
  const roofH = 24
  // Chimney stands behind the roof
  const chimneyX = cx + 13
  const chimneyTop = base - wall - roofH - 2
  rect(land, chimneyX, chimneyTop, 8, 20, hex('#3a3346'))
  rect(land, chimneyX - 1, chimneyTop - 2, 10, 3, SNOW)
  for (let i = 0; i <= roofH; i++) {
    const y = base - wall - roofH + i + 1
    const reach = Math.round((i / roofH) * (half + 7))
    rect(land, cx - reach, y, reach * 2 + 1, 1, LOG)
    if (i % 4 === 3) rect(land, cx - reach, y, reach * 2 + 1, 1, LOG_LINE)
    const thick = Math.min(reach, 7)
    rect(land, cx - reach, y, thick + 1, 1, SNOW)
    rect(land, cx + reach - thick, y, thick + 1, 1, SNOW_SHADE)
  }
  rect(land, cx - half - 7, base - wall + 2, 8, 1, SNOW)
  rect(land, cx + half, base - wall + 2, 8, 1, SNOW_SHADE)
  // Attic light, window and door
  rect(land, cx - 2, base - wall - 8, 5, 5, LIGHT)
  rect(land, cx, base - wall - 8, 1, 5, LOG_LINE)
  rect(land, cx - 19, base - 15, 16, 10, LOG_LINE)
  rect(land, cx - 18, base - 14, 14, 8, LIGHT)
  rect(land, cx - 18, base - 10, 14, 4, hex('#f5ad5f'))
  rect(land, cx - 11, base - 14, 1, 8, LOG_LINE)
  rect(land, cx - 20, base - 5, 18, 1, SNOW)
  rect(land, cx + 5, base - 16, 12, 16, LOG_LINE)
  rect(land, cx + 6, base - 15, 10, 15, hex('#7a4a3c'))
  rect(land, cx + 8, base - 13, 6, 5, LIGHT)
  rect(land, cx - half - 3, base, half * 2 + 7, 2, SNOW_SHADE)
  // Light on the snow
  glow(land, cx - 11, base + 9, 26, 7, hex('#ffdca0'), 0.75, base + 2)

  // Two dark pines frame the clearing
  const frameY = ground + Math.round(h * 0.1)
  pine(land, cx - 98, frameY, 92, hex('#0c1a38'), hex('#3b5685'))
  pine(land, cx - 78, frameY - 6, 60, hex('#0f2042'), hex('#3b5685'))
  pine(land, cx + 92, frameY + 2, 78, hex('#0c1a38'), hex('#3b5685'))

  const stars = createStars(w, Math.round(h * 0.4), 27, 0.9)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintStars(out, stars, t, SNOW)
      paintFlash(out, lightning(t, storm) * 0.22, hex('#d5e2ff'), ground)
      overlay(out, land)

      // Smoke: puffs that rise, widen and thin out
      for (let i = 0; i < 9; i++) {
        const age = (t * 0.085 + i / 9) % 1
        const x = chimneyX + 4 + age * age * 22 + Math.sin(age * 7 + i) * 2.5
        const y = chimneyTop - 4 - age * 52
        const r = 2 + age * 6
        for (let dy = -Math.ceil(r); dy <= r; dy++) {
          for (let dx = -Math.ceil(r); dx <= r; dx++) {
            if (Math.hypot(dx, dy) <= r) tint(out, x + dx, y + dy, hex('#c2d0e6'), 0.3 * (1 - age))
          }
        }
      }

      if (rain > 0 || storm > 0) {
        paintRain(out, t, Math.max(rain, storm), SNOW)
        return
      }
      const count = Math.min(FLAKES.length, Math.round((w * h) / 1100))
      for (let i = 0; i < count; i++) {
        const flake = FLAKES[i]!
        const y = (flake.y * h + t * flake.speed) % h
        const x = (flake.x * w + Math.sin(t * 0.5 + flake.phase) * 5 + w) % w
        tint(out, x, y, SNOW, flake.near ? 0.85 : 0.5)
        if (flake.near) tint(out, x + 1, y, SNOW, 0.5)
      }
    },
  }
}

