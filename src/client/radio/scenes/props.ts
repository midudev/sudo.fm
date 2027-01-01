/** Things that show up in more than one scene. */
import {
  clamp,
  createRng,
  dither,
  dot,
  glow,
  hex,
  mix,
  noise,
  rect,
  tint,
  type Color,
  type Pixels,
} from './pixels.ts'
import { inEllipse, stamp } from './shapes.ts'

// ─── City ─────────────────────────────────────────────────────────────────

/** A city window that somebody switches on and off every now and then. */
export interface CityLight {
  x: number
  y: number
  on: Color
  off: Color
  period: number
  phase: number
}

interface SkylineOptions {
  seed: number
  base: number
  min: number
  max: number
  color: Color
  light: Color
  /** Chance of each window being lit. */
  lit?: number
  /** No lights below this row. */
  darkBelow?: number
}

export const skyline = (p: Pixels, options: SkylineOptions): CityLight[] => {
  const { seed, base, min, max, color, light, lit = 0.09, darkBelow = base - 4 } = options
  const rng = createRng(seed)
  const lights: CityLight[] = []
  for (let x = -6; x < p.w; ) {
    const bw = 14 + Math.floor(rng() * 20)
    const bh = Math.round(min + rng() * (max - min))
    rect(p, x, base - bh, bw, bh, color)
    if (rng() < 0.3) rect(p, x + Math.floor(bw / 2), base - bh - 6, 1, 6, color)
    if (rng() < 0.4) rect(p, x + 3, base - bh - 3, Math.max(4, bw - 10), 3, color)
    for (let y = base - bh + 5; y < darkBelow; y += 6) {
      for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
        if (rng() > lit) continue
        rect(p, wx, y, 2, 2, light)
        if (rng() < 0.5) lights.push({ x: wx, y, on: light, off: color, period: 24 + rng() * 50, phase: rng() * 70 })
      }
    }
    x += bw + (rng() < 0.25 ? 3 : 0)
  }
  return lights
}

/** Drops the lights that a closer building ended up hiding. */
export const visibleLights = (p: Pixels, lights: readonly CityLight[]): CityLight[] =>
  lights.filter(({ x, y, on }) => x >= 0 && x < p.w - 1 && p.data[y * p.w + x] === on && p.data[y * p.w + x + 1] === on)

export const paintLights = (out: Pixels, lights: readonly CityLight[], t: number): void => {
  for (const light of lights) {
    if ((t + light.phase) % light.period > light.period * 0.62) rect(out, light.x, light.y, 2, 2, light.off)
  }
}

// ─── Nature ───────────────────────────────────────────────────────────────

export const pine = (p: Pixels, x: number, base: number, height: number, color: Color, snow: Color | null = null): void => {
  const width = height * 0.24
  const tier = Math.max(5, Math.round(height / 5))
  for (let y = 0; y < height; y++) {
    const k = y / height
    const local = (y % tier) / tier
    const half = Math.round(width * (k * 0.78 + local * 0.22))
    rect(p, x - half, base - height + y, half * 2 + 1, 1, color)
    // Snow rests on the left end of each tier.
    if (snow !== null && half > 2 && y % tier >= tier - 2) {
      rect(p, x - half, base - height + y, Math.ceil(half * 0.55), 1, snow)
    }
  }
  rect(p, x - 1, base, 2, 3, color)
}

/** The Milky Way: a diagonal band of dust and tiny stars. */
export const galaxy = (p: Pixels, bottom: number, seed: number, dust: Color, star: Color): void => {
  const rng = createRng(seed)
  for (let y = 0; y < bottom; y++) {
    for (let x = 0; x < p.w; x++) {
      const axis = (x - p.w * 0.5) * 0.5 + (y - bottom * 0.45) * 0.87
      const off = Math.abs(axis) / (34 + noise(x / 50, y / 50, seed) * 34)
      if (off >= 1) continue
      const cloud = noise(x / 22, y / 22, seed + 1) * 0.6 + noise(x / 8, y / 8, seed + 2) * 0.4
      const level = Math.floor((1 - off) * cloud * 7 + dither(x, y)) / 7
      if (level > 0.1) tint(p, x, y, dust, level * 0.55)
      if (rng() < (1 - off) * 0.045) tint(p, x, y, star, 0.3 + rng() * 0.5)
    }
  }
}

// ─── Fire ─────────────────────────────────────────────────────────────────

const FLAME = ['#c2412b', '#ef7a33', '#fdb54a', '#ffe08a', '#fff4cf'].map(hex)
export const FIRELIGHT = hex('#ff9a4a')

/** Flames licking up from (x, y). */
export const paintFire = (out: Pixels, x: number, y: number, width: number, height: number, t: number): void => {
  for (let up = 0; up < height; up++) {
    const k = up / height
    const half = (width / 2) * (1 - k) ** 0.7
    const sway = (noise(up / 9 - t * 1.6, 0, 17) - 0.5) * k * width * 0.55
    for (let dx = -Math.ceil(half) - 2; dx <= half + 2; dx++) {
      const edge = 1 - Math.abs(dx - sway) / (half + 0.5)
      const heat = edge * 1.1 - k ** 1.3 * 1.02 + (noise(dx / 4.5, up / 7 - t * 2.6, 18) - 0.5) * 0.95
      if (heat <= 0.02) continue
      dot(out, x + dx, y - up, FLAME[clamp(Math.floor(heat * 5.2), 0, 4)]!)
    }
  }
}

/** Firelight breathes instead of flickering. */
export const fireLevel = (t: number): number => 0.9 + (noise(t * 1.3, 0, 23) - 0.5) * 0.28

export const paintSparks = (out: Pixels, x: number, y: number, rise: number, t: number, count = 9): void => {
  for (let i = 0; i < count; i++) {
    const age = (t * (0.16 + (i % 3) * 0.04) + i * 0.37) % 1
    const sx = x + Math.sin(age * 5 + i * 2.1) * (4 + age * 12) + ((i % 5) - 2) * 3
    tint(out, sx, y - age * rise, FLAME[i % 2 === 0 ? 2 : 1]!, 1 - age)
  }
}

// ─── Cat ──────────────────────────────────────────────────────────────────

export interface CatCoat {
  fur: Color
  light: Color
  dark: Color
  line: Color
}

export const GINGER: CatCoat = { fur: hex('#d27a3f'), light: hex('#f0a866'), dark: hex('#9a4e2c'), line: hex('#3a1c1c') }
export const GREY: CatCoat = { fur: hex('#6d6a86'), light: hex('#9a97b0'), dark: hex('#4a4763'), line: hex('#1d1a2e') }

/** A curled-up cat, fast asleep. Only its back moves, as slowly as it breathes. */
export const paintSleepingCat = (
  out: Pixels,
  x: number,
  y: number,
  scale: number,
  t: number,
  coat: CatCoat,
  facing: 1 | -1 = 1,
): void => {
  const breath = (Math.sin(t * 1.3) + 1) * 0.5
  stamp(out, x, y, scale, [-20, -20, 22, 1], (flip, v) => {
    const u = flip * facing
    const ear = (tip: number) => v < -10 && v > -16.5 && Math.abs(u - tip) < (v + 16.5) * 0.5
    const head = inEllipse(u, v, 13, -6.6, 7.6, 6.2)
    if (head || ear(9.2) || ear(17)) {
      if (v > -6.6 && v < -5.5 && ((u > 9.4 && u < 12) || (u > 15 && u < 17.6))) return coat.line
      if (v > -4.6 && v < -3.4 && Math.abs(u - 13.6) < 0.8) return coat.line
      if (v > -4.4 && inEllipse(u, v, 13.5, -2.6, 4.4, 2.6)) return coat.light
      if (v < -9.4 && v > -12.4 && Math.abs(u - 13) < 0.7) return coat.dark
      return v < -10.5 && !ear(9.2) && !ear(17) ? coat.light : coat.fur
    }
    // The tail wraps around the front, all the way to the nose
    if (u < 9 && v > -5.4 && inEllipse(u, v, -2, -5, 18, 5.2) && !inEllipse(u, v, -1, -7.4, 15, 4.6)) {
      return u > 4.5 ? coat.light : v > -1.4 ? coat.dark : coat.fur
    }
    if (!inEllipse(u, v, -2, -7.6, 16.6, 8 + breath * 0.9)) return null
    const back = -7.6 - (8 + breath * 0.9) * Math.sqrt(Math.max(0, 1 - ((u + 2) / 16.6) ** 2))
    if (v < back + 1.4) return coat.light
    const stripe = (((u + 30) % 5) + 5) % 5
    if (stripe < 1.5 && v < back + 6) return coat.dark
    return v > -3.4 ? coat.dark : coat.fur
  })
}

// ─── Dog ──────────────────────────────────────────────────────────────────

const DOG = {
  fur: hex('#a5673d'),
  light: hex('#c98a55'),
  saddle: hex('#4d3038'),
  saddleLight: hex('#6e4648'),
  cream: hex('#f3e3c8'),
  creamDark: hex('#cfb196'),
  ear: hex('#6b3d30'),
  line: hex('#2a1620'),
  collar: hex('#3f8f92'),
  tag: hex('#ffd27a'),
}

/** A beagle stretched out with its chin on its paws. Every now and then it wags in its dreams. */
export const paintSleepingDog = (
  out: Pixels,
  x: number,
  y: number,
  scale: number,
  t: number,
  facing: 1 | -1 = 1,
): void => {
  const breath = (Math.sin(t * 1.05 + 1) + 1) * 0.5
  const dreaming = t % 21 < 2.4
  const wag = dreaming ? Math.abs(Math.sin(t * 7)) * 3.4 : 0
  stamp(out, x, y, scale, [-33, -18, 31, 1], (flip, v) => {
    const u = flip * facing
    // A long ear hangs over the cheek
    if (inEllipse(u, v, 11.4 - (v + 8) * 0.1, -6.4, 3.3, 6)) return v < -11 ? DOG.fur : v > -2.2 ? DOG.saddle : DOG.ear
    // Head: round skull, long muzzle
    const skull = inEllipse(u, v, 15, -9, 6.8, 6.4)
    const muzzle = inEllipse(u, v, 22, -6, 6.6, 3)
    if (skull || muzzle) {
      if (inEllipse(u, v, 27.5, -7.6, 1.5, 1.3)) return DOG.line
      if ((v > -9 && v < -8.2 && u > 17 && u < 19.6) || (v > -9.7 && v < -8.9 && ((u > 16.2 && u < 17.1) || (u > 19.4 && u < 20.2)))) return DOG.line
      if (v > -4.4 && u > 15) return DOG.creamDark
      if (muzzle && u + v * 0.6 > 14.6) return DOG.cream
      return v < -13.4 || (v < -10.4 && u > 19) ? DOG.light : DOG.fur
    }
    // Collar with its tag
    if (u > 7.2 && u < 10 && v > -12.4 && v < -2.6) return v > -5 && u > 8 ? DOG.tag : DOG.collar
    // Front legs reach forward under the chin
    if (u > 4 && u < 25.5 && v > -3.3 && v < 0.2 && !(u > 24.4 && v < -2.2)) return v > -0.8 ? DOG.creamDark : DOG.cream
    // Hind leg, folded
    if (inEllipse(u, v, -9.5, -1.3, 6.6, 1.7)) return v > -0.8 ? DOG.creamDark : DOG.cream
    if (inEllipse(u, v, -15.4, -5.8, 7.6, 6.2)) {
      const rim = !inEllipse(u, v, -15.4, -5.4, 6.8, 5.8)
      return rim && v < -5 ? DOG.light : DOG.fur
    }
    // Tail along the floor, with a white tip
    const along = (-20 - u) / 11
    if (along > 0 && along < 1 && Math.abs(v + 2.6 - along * 1.2 + along ** 2 * wag) < 1.5 - along * 0.5) {
      return along > 0.62 ? DOG.cream : DOG.fur
    }
    const ry = 7.4 + breath * 0.9
    if (!inEllipse(u, v, -4.5, -6.6, 16.5, ry)) return null
    const back = -6.6 - ry * Math.sqrt(Math.max(0, 1 - ((u + 4.5) / 16.5) ** 2))
    if (v > -3) return DOG.creamDark
    if (u > 4.5) return v < back + 1.2 ? DOG.light : DOG.fur
    if (v < back + 1.2) return DOG.saddleLight
    return v < -5.4 + Math.sin(u * 0.7) * 0.9 ? DOG.saddle : DOG.fur
  })
}

// ─── Small things ─────────────────────────────────────────────────────────

/** Two curls of steam above a cup. */
export const paintSteam = (out: Pixels, x: number, y: number, t: number, color: Color, height = 12): void => {
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < height; k++) {
      const drift = Math.sin(k * 0.55 - t * 1.5 + i * 2.4) * (0.6 + k * 0.1)
      tint(out, x + i * 4 + drift, y - k, color, 0.42 * (1 - k / height))
    }
  }
}

/** A lamp bulb or paper lantern with its halo. */
export const lantern = (p: Pixels, x: number, y: number, w: number, h: number, color: Color, halo: number): void => {
  glow(p, x + w / 2, y + h / 2, halo, halo, color, 0.4)
  rect(p, x + 1, y, w - 2, h, color)
  rect(p, x, y + 1, w, h - 2, color)
  rect(p, x + 1, y + 1, Math.max(1, Math.floor(w / 3)), h - 2, mix(color, hex('#fff6dc'), 0.55))
}
