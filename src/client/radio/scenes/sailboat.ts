/** Velero: adrift on a sea that lights up wherever something touches it. */
import {
  bakeGlow,
  blit,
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
  reflect,
  terrain,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { galaxy } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#0a1426')
const LAMP = hex('#ffcf85')
const SPARK = hex('#4ff5dc')
const FOAM = hex('#c8fff2')
const WOOD = hex('#b9774c')
const MARK = hex('#ff00ff')

/** Everything on the boat that holds still. `x` is the middle of the hull and `y` the water. */
const paintBoat = (p: Pixels, x: number, y: number, mast: number) => {
  const sheer = (u: number) => -15 - (u > 0 ? (u / 78) ** 2 * 6 : (u / 78) ** 2 * 1.5)
  const canvas = (points: readonly (readonly [number, number])[], seam: (dx: number, dy: number) => boolean) => {
    poly(p, points.map(([dx, dy]) => [x + dx, y + dy] as const), MARK)
    for (let py = Math.max(0, y - mast - 4); py < y; py++) {
      for (let px = Math.max(0, x - 80); px < Math.min(p.w, x + 82); px++) {
        const at = py * p.w + px
        if (p.data[at] !== MARK) continue
        const dx = px - x
        const dy = py - y
        // Starlight at the top, the lantern at the bottom
        const warm = clamp(1 - Math.hypot((dx + 44) / 62, (dy + 30) / 46))
        const cold = mix(hex('#6d8ba6'), hex('#c3d3dc'), clamp((-dy / mast) * 0.9 + 0.1))
        const tone = mix(cold, hex('#ffdba6'), Math.floor(warm * 8 + dither(px, py)) / 8)
        p.data[at] = seam(dx, dy) ? mix(tone, INK, 0.2) : tone
      }
    }
  }

  // Jib and mainsail, full of a very light wind
  const head = -mast
  const leech = Array.from({ length: 9 }, (_, i) => {
    const k = i / 8
    return [6 - k * 68 - Math.sin(k * Math.PI) * 9, head + 5 + k * (mast - 34)] as const
  })
  canvas([[6, head + 5], ...leech, [-62, -29], [6, -32]], (dx, dy) => (dy + 400) % 17 === 0 || (dy < -40 && Math.abs(dx + 6) < 1 && dy > head + 40))
  const luff = Array.from({ length: 7 }, (_, i) => {
    const k = i / 6
    return [14 + k * 4 + Math.sin(k * Math.PI) * 7, head + 20 + k * (mast - 46)] as const
  })
  canvas([[12, head + 18], [72, -24], ...[...luff].reverse()], (_, dy) => (dy + 403) % 19 === 0)
  // A turquoise star, the boat's own mark
  const sx = x - 12
  const sy = y + head + Math.round(mast * 0.42)
  for (const [dx, dy, w0, h0] of [[0, -4, 1, 9], [-4, 0, 9, 1], [-1, -2, 3, 5], [-2, -1, 5, 3]] as const) rect(p, sx + dx, sy + dy, w0, h0, hex('#2f9a9a'))

  // Rigging
  line(p, x + 10, y + head + 10, x + 76, y - 20, 1, hex('#8fa3b5'))
  line(p, x + 8, y + head + 4, x - 70, y - 17, 1, hex('#5f7890'))
  rect(p, x + 8, y + head, 3, mast - 16, hex('#d9c3a0'))
  rect(p, x + 10, y + head, 1, mast - 16, hex('#7d6a62'))
  line(p, x + 8, y - 31, x - 64, y - 28, 2, WOOD)
  rect(p, x + 7, y - 33, 5, 4, hex('#7d6a62'))

  // Hull
  for (let u = -72; u <= 80; u++) {
    const top = Math.round(sheer(u))
    const bottom = u > 58 ? -Math.round(((u - 58) / 22) ** 1.5 * 20) : u < -62 ? -Math.round((-62 - u) * 0.8) : 0
    for (let v = top; v < bottom; v++) {
      const k = (v - top) / (bottom - top)
      const color = v === top ? WOOD : v === top + 1 ? hex('#7d4f3c') : k > 0.78 ? hex('#a8403f') : v === top + 5 ? hex('#2f7f8a') : mix(hex('#e6e2da'), hex('#7f9db0'), Math.floor(k * 5 + dither(x + u, v + 99)) / 6)
      rect(p, x + u, y + v, 1, 1, u < -66 ? mix(color, INK, 0.3) : color)
    }
  }
  // Cabin with the lights on
  poly(p, [[x - 30, y - 15], [x - 28, y - 25], [x + 18, y - 25], [x + 25, y - 16]], hex('#d6d2cc'))
  rect(p, x - 29, y - 26, 48, 2, WOOD)
  rect(p, x - 29, y - 17, 50, 2, hex('#93a5b2'))
  for (const dx of [-23, -11, 1]) {
    rect(p, x + dx - 1, y - 23, 10, 6, hex('#7d4f3c'))
    rect(p, x + dx, y - 22, 8, 4, LAMP)
    rect(p, x + dx, y - 22, 3, 2, hex('#fff0c9'))
  }
  // Rails at the bow and the stern, tiller
  for (const u of [44, 54, 64, 73]) rect(p, x + u, y + Math.round(sheer(u)) - 8, 1, 8, hex('#a9b9c4'))
  line(p, x + 44, y - 25, x + 74, y - 28, 1, hex('#a9b9c4'))
  for (const u of [-70, -60]) rect(p, x + u, y - 25, 1, 9, hex('#a9b9c4'))
  line(p, x - 70, y - 25, x - 60, y - 25, 1, hex('#a9b9c4'))
  line(p, x - 66, y - 18, x - 48, y - 21, 2, WOOD)
  rect(p, x - 75, y - 15, 3, 17, hex('#7d4f3c'))
  // Flag at the stern
  rect(p, x - 72, y - 32, 1, 16, hex('#a9b9c4'))
}

/** Lying back against the cabin with the music on, counting stars. `x` is the cabin and `y` the deck. */
const paintSailor = (p: Pixels, x: number, y: number, t: number) => {
  const skin = hex('#dd9c78')
  const hair = hex('#4a2a30')
  const knit = hex('#e0634f')
  const denim = hex('#4b6fa3')
  const far = mix(denim, INK, 0.35)
  const beat = Math.sin(t * 2.3) > 0.3 ? 1 : 0
  const breath = Math.sin(t * 1.1) > 0 ? 1 : 0
  // Far leg stretched out, near knee up
  line(p, x + 14, y - 4, x + 29, y - 3, 4, far)
  line(p, x + 29, y - 3, x + 39, y - 3, 3, far)
  rect(p, x + 40, y - 6, 3, 5, mix(skin, INK, 0.2))
  poly(p, [[x + 1, y - 13], [x + 7, y - 17 - breath], [x + 18, y - 7], [x + 17, y], [x + 9, y]], knit)
  for (const k of [0, 1, 2]) line(p, x + 5 + k * 4, y - 9 + k * 3, x + 9 + k * 4, y - 15 + k * 4 - breath, 1, hex('#f6d3b8'))
  line(p, x + 14, y - 4, x + 24, y - 14, 5, denim)
  line(p, x + 24, y - 14, x + 30, y - 4, 4, denim)
  rect(p, x + 28, y - 2 - beat, 6, 2, skin)
  // Face to the sky
  const hx = x + 1
  const hy = y - 20
  ellipse(p, hx - 1, hy, 6, 6, hair)
  ellipse(p, hx + 1, hy - 1, 5, 5, skin)
  poly(p, [[hx - 7, hy - 2], [hx - 3, hy - 7], [hx + 1, hy - 7], [hx - 1, hy - 3], [hx - 2, hy + 5], [hx - 6, hy + 4]], hair)
  rect(p, hx + 5, hy - 3, 2, 2, skin)
  const blink = t % 5.7 < 0.2
  rect(p, hx + 3, hy - 4, blink ? 2 : 1, blink ? 1 : 2, INK)
  rect(p, hx + 4, hy + 1, 2, 1, hex('#a8484a'))
  rect(p, hx + 5, hy, 1, 1, hex('#a8484a'))
  tint(p, hx + 2, hy, hex('#e06a5a'), 0.6)
  // Headphones, and an arm behind the head
  line(p, hx - 3, hy - 7, hx - 1, hy, 1, hex('#f3e6cf'))
  ellipse(p, hx - 1, hy + 1, 2, 2, hex('#f3e6cf'))
  line(p, x + 5, y - 13, x - 4, y - 13, 3, mix(knit, hex('#ffffff'), 0.12))
  line(p, x - 5, y - 14, x - 5, y - 18, 3, mix(knit, hex('#ffffff'), 0.12))
  rect(p, x - 5, y - 21, 3, 2, skin)
}

/** A dolphin along its path: `angle` is where it is heading. */
const paintDolphin = (p: Pixels, x: number, y: number, angle: number, bend: number) => {
  const skin = hex('#5f8fb0')
  const belly = hex('#e2f4f2')
  const at = (along: number, side: number) => {
    const a = angle + along * bend
    return [x + Math.cos(a) * along - Math.sin(a) * side, y + Math.sin(a) * along + Math.cos(a) * side] as const
  }
  poly(p, [at(-17, 0), at(-24, -5), at(-21, 0), at(-24, 5)], skin)
  for (let s = -18; s <= 15; s += 0.5) {
    const k = (s + 18) / 33
    const r = 5.6 * Math.sin(Math.PI * k ** 1.5 * 0.93) ** 0.85 + 0.7
    const [bx, by] = at(s, 0)
    ellipse(p, bx, by, r, r, skin)
  }
  for (let s = -7; s <= 14; s += 0.5) {
    const [bx, by] = at(s, 3.4 - Math.abs(s - 5) * 0.12)
    rect(p, bx, by, 2, 2, belly)
  }
  const [nx, ny] = at(15, 1)
  const [lx, ly] = at(21, 1.6)
  line(p, nx, ny, lx, ly, 3, skin)
  // The smile goes all the way to the eye
  const [mx, my] = at(20, 2.4)
  const [cx, cy] = at(12.4, 2.4)
  line(p, cx, cy, mx, my, 1, hex('#2f5a78'))
  poly(p, [at(-3, -4), at(-8, -11), at(-10, -10), at(-9, -4)], skin)
  poly(p, [at(5, 3), at(-1, 10), at(-2, 8), at(1, 3)], hex('#3f6b8c'))
  const [ex, ey] = at(11, -1.4)
  rect(p, ex, ey, 2, 2, INK)
  rect(p, ex + 1, ey, 1, 1, hex('#ffffff'))
}

export const createSailboat: SceneFactory = (w, h) => {
  const horizon = Math.round(h * 0.6)
  const water = Math.round(h * 0.755)
  const cx = Math.round(w / 2)
  const boat = cx - Math.round(Math.min(w * 0.04, 20))
  const mast = Math.round(clamp(h * 0.6, 118, 178))

  const sky = createPixels(w, h)
  gradient(sky, 0, horizon, ['#060920', '#0b1638', '#123058', '#1c5272', '#35858c', '#86c9b0'], 22)
  galaxy(sky, Math.round(horizon * 0.86), 87, hex('#6fa8d6'), hex('#eafcff'))
  const stars = createStars(w, horizon - 8, 54, 1.5)
  glow(sky, cx + Math.min(w * 0.34, 150), horizon, 120, 40, hex('#d9f2c0'), 0.4)

  const land = createPixels(w, h)
  const isle = cx + Math.round(Math.min(w * 0.36, 158))
  const hill = (center: number, half: number, tall: number) => (x: number) => horizon - tall * Math.max(0, 1 - ((x - center) / half) ** 2) ** 0.8 - noise(x / 6, 0, 5) * 1.6 * (Math.abs(x - center) < half ? 1 : 0)
  terrain(land, hill(isle + 30, 74, 21), horizon, hex('#1f5668'))
  terrain(land, hill(isle, 44, 12), horizon, hex('#143b50'))
  const rng = createRng(3)
  for (let i = 0; i < 9; i++) rect(land, isle - 26 + i * 6 + rng() * 3, horizon - 2 - rng() * 5, 1, 1, LAMP)
  terrain(land, hill(cx - Math.min(w * 0.46, 216), 60, 9), horizon, hex('#2a6a76'))

  const hull = createPixels(w, h)
  paintBoat(hull, boat, water, mast)
  const halo = bakeGlow(w, h, boat + 2, water + 2, 118, Math.min(30, (h - water) * 0.7), horizon)
  const sheen = bakeGlow(w, h, boat - 50, water + 14, 46, 26, water)

  // What the plankton does on its own: lazy swells that glow as they fold
  const sparks = Array.from({ length: Math.round((w * (h - horizon)) / 190) }, () => ({ x: rng() * w, y: rng(), phase: rng() * 9 }))
  const frame = createPixels(w, h)
  const swimmer = createPixels(64, 64)
  const jumper = createPixels(64, 64)

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#eafcff'))
      if (weather > 0) for (let i = 0; i < horizon * w; i++) out.data[i] = mix(out.data[i]!, hex('#1d3a52'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#dcfff8'), horizon)
      // A shooting star, now and then
      const fall = (t + 3) % 17
      if (fall < 1.4 && weather === 0) {
        const hx = w * 0.2 + fall * 62
        const hy = horizon * 0.14 + fall * 19
        for (let k = 0; k < 26; k++) tint(out, hx - k * 1.5, hy - k * 0.46, hex('#eafcff'), (1 - k / 26) * (1 - fall / 1.4))
      }
      overlay(out, land)

      // Boat, sailor and lantern go up and down with the swell
      const bob = Math.round(Math.sin(t * 0.7) * 1.2)
      frame.data.set(hull.data)
      paintSailor(frame, boat + 27, water - 16, t)
      for (let k = 0; k < 11; k++) {
        const wave = Math.sin(t * 2.2 - k * 0.6) * (k / 11) * 1.6
        rect(frame, boat - 73 - k, water - 32 + wave + k * 0.25, 1, 7 - k * 0.5, k < 3 ? hex('#f3ece0') : hex('#e0634f'))
      }
      const swing = Math.sin(t * 0.9) * 1.4
      line(frame, boat - 56, water - 27, boat - 56 + swing, water - 23, 1, hex('#8fa3b5'))
      rect(frame, boat - 58 + swing, water - 23, 5, 7, hex('#7d4f3c'))
      rect(frame, boat - 57 + swing, water - 22, 3, 5, hex('#fff0c9'))

      // The same boat, upside down and broken by the ripples
      reflect(out, horizon, t, hex('#05182c'), { near: 0.3, far: 0.74, sway: 0.8 })
      for (let y = water; y < h; y++) {
        const source = water - 1 - Math.round((y - water) * 1.25) - bob
        if (source < 0) break
        const shift = Math.round(Math.sin(y * 0.85 + t * 1.2) * (1 + (y - water) * 0.05) + Math.sin(y * 0.31 - t * 0.7) * 1.2)
        for (let x = 0; x < w; x++) {
          const color = frame.data[source * w + clamp(x + shift, 0, w - 1)]!
          if (color !== 0 && dither(x, y) > 0.12) tint(out, x, y, mix(color, hex('#0d3a4c'), 0.55), 0.62 - (y - water) * 0.003)
        }
      }

      // ── Living light ──
      for (let y = horizon + 3; y < h; y++) {
        const near = (y - horizon) / (h - horizon)
        const thin = 1.6 + near * 3
        for (let x = 0; x < w; x++) {
          const patch = clamp(noise(x / 90 + t * 0.02, y / 26, 61) * 2 - 0.66)
          if (patch === 0) continue
          const fold = noise(x / (20 + near * 30) - t * 0.06, y / thin + t * 0.1, 62)
          if (fold > 0.72) tint(out, x, y, SPARK, (fold - 0.68) * 1.9 * (0.3 + near * 0.7) * patch)
        }
      }
      halo(out, SPARK, 0.44 + Math.sin(t * 0.8) * 0.04)
      for (const { x, y, phase } of sparks) {
        const level = Math.sin(t * 0.7 + phase * 3)
        if (level > 0.3) tint(out, (x + t * 1.2) % w, horizon + 5 + y * (h - horizon - 6), FOAM, (level - 0.3) * 0.9 * (0.3 + y * 0.7))
      }
      // The line where hull and sea meet, and the trail behind
      for (let u = -74; u < 62; u++) {
        const level = 0.5 + noise(u / 5 + t * 0.9, 0, 9) * 0.5
        tint(out, boat + u, water + bob, FOAM, level)
        tint(out, boat + u, water + bob + 1, SPARK, level * 0.85)
        if (noise(u / 7 + t * 0.5, 1, 9) > 0.45) tint(out, boat + u, water + bob + 2, SPARK, 0.5)
      }
      for (let i = 0; i < 90; i++) {
        const k = i / 90
        for (const side of [-1, 1]) {
          const y = water + 2 + k * 3 + side * (1 + k * 7) + Math.sin(i * 0.3 + t) * 0.8
          if (noise(i / 4 + t * 0.9, side, 10) > 0.36) tint(out, boat - 72 - i, y, k < 0.25 ? FOAM : SPARK, 0.85 * (1 - k))
        }
      }

      blit(out, frame, 0, bob)
      glow(out, boat - 56, water - 19 + bob, 44, 36, LAMP, 0.5)
      sheen(out, LAMP, 0.3)
      if (t % 4 < 2) glow(out, boat + 9, water - mast + bob, 9, 9, hex('#ffffff'), 0.7)
      disc(out, boat + 9, water - mast - 1 + bob, 1, hex('#fff6dc'))

      // ── Dolphins ──
      // One swims under the surface and only its light shows
      const dive = ((t * 11 + w * 0.2) % (w + 140)) - 70
      const depth = water + (h - water) * 0.52 + Math.sin(t * 0.8) * 3
      swimmer.data.fill(0)
      paintDolphin(swimmer, 32, 32, Math.sin(t * 0.8) * 0.14, Math.sin(t * 2.4) * 0.007)
      for (let i = 0; i < swimmer.data.length; i++) {
        if (swimmer.data[i] === 0) continue
        const edge = swimmer.data[i - 64] === 0 || swimmer.data[i + 64] === 0 || swimmer.data[i - 1] === 0 || swimmer.data[i + 1] === 0
        tint(out, Math.round(dive) - 32 + (i % 64), Math.round(depth) - 32 + Math.floor(i / 64), edge ? FOAM : SPARK, edge ? 0.7 : 0.42)
      }
      for (let i = 0; i < 64; i++) {
        const k = i / 64
        const y = depth + Math.sin(t * 0.8 - i * 0.05) * 3
        for (const side of [-1, 1]) if (noise(i / 3 + t, side, 12) > 0.3 + k * 0.3) tint(out, dive - 24 - i, y + side * (1 + k * 4), SPARK, 0.7 * (1 - k))
      }
      // Another one jumps, all drops of light
      const jump = ((t + 9) % 15) - 11
      const from = boat + Math.min(92, w * 0.5 - 62)
      if (jump > -0.3 && jump < 3.6) {
        const k = clamp(jump / 2.6)
        const leapX = from + (k - 0.5) * 52
        const rise = Math.sin(k * Math.PI) * 42
        const y = water + 11 - rise
        if (k > 0 && k < 1) {
          jumper.data.fill(0)
          paintDolphin(jumper, 32, 32, (k - 0.5) * 2, 0.014)
          for (let sy = 0; sy < 64; sy++) {
            const py = Math.round(y) - 32 + sy
            if (py >= water + 8 || py < 0) continue
            for (let sx = 0; sx < 64; sx++) {
              const color = jumper.data[sy * 64 + sx]!
              const px = Math.round(leapX) - 32 + sx
              if (color !== 0 && px >= 0 && px < w) out.data[py * w + px] = color
            }
          }
        }
        for (let i = 0; i < 22; i++) {
          const age = jump - (i % 2 === 0 ? 0.1 : 2.4) - (i % 5) * 0.06
          if (age < 0 || age > 1.3) continue
          const origin = from + (i % 2 === 0 ? -24 : 24)
          const speed = (i * 0.618) % 1
          tint(out, origin + (speed - 0.5) * 34 * age, water + 9 - (18 + speed * 14) * age + 20 * age * age, FOAM, 1 - age / 1.3)
        }
        for (const [origin, start] of [[from - 24, 0], [from + 24, 2.3]] as const) {
          const age = (jump - start) / 1.5
          if (age > 0 && age < 1) for (let a = 0; a < 40; a++) tint(out, origin + Math.cos(a * 0.157) * (6 + age * 18), water + 9 + Math.sin(a * 0.157) * (2 + age * 4), FOAM, 1 - age)
        }
      }
      paintRain(out, t, weather, hex('#cfeef0'))
    },
  }
}
