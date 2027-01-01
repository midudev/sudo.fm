/** Océano: a whale and her calf gliding through the blue. */
import {
  clamp,
  createPixels,
  createRng,
  dither,
  dot,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  noise,
  paintFlash,
  rect,
  terrain,
  tint,
  overlay,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'

const RIM = hex('#6fb4c4')
const BACK = hex('#24597a')
const SKIN = hex('#143b5b')
const FLANK = hex('#0e2b47')
const THROAT = hex('#a9cdd3')
const THROAT_SHADE = hex('#7aa9b8')
const GROOVE = hex('#5d92a6')
const INK = hex('#071d33')

/** Falls from 1 to 0 along a fin, blunt at the root and thin at the tip. */
const taper = (k: number) => Math.sqrt(1 - k) * (0.55 + Math.sin(Math.min(1, k * 1.6 + 0.2) * Math.PI) * 0.45)

/**
 * Swims to the right. `size` is its length, `u` runs from the tail (0) to the
 * nose (1) and the tail beats once every five seconds.
 */
const paintWhale = (out: Pixels, left: number, y: number, size: number, t: number) => {
  const x = Math.round(left)
  const spine = (u: number) =>
    y + Math.sin(t * 1.25 - u * 2.4) * size * 0.055 * (1 - u) ** 2 - Math.sin(u * Math.PI) * size * 0.02
  const girth = (u: number) => clamp(u * 1.35 + 0.05) ** 1.5 * Math.sqrt(clamp((1 - u) / 0.16))
  // The dorsal fin is part of the back: it swells slowly and ends in a hook
  const dorsal = (u: number) => {
    if (u > 0.43 || u < 0.25) return 0
    return u > 0.285 ? ((0.43 - u) / 0.145) ** 2.1 : ((u - 0.25) / 0.035) ** 1.7
  }
  const above = (u: number) =>
    Math.max(1, size * (0.1 * girth(u) * (1 - clamp((u - 0.66) / 0.34) ** 2 * 0.4) + 0.042 * dorsal(u)))
  const below = (u: number) => Math.max(1, size * 0.132 * girth(u))
  // Where the pale throat starts: along the mouth, then down to the belly
  const jaw = (u: number) => (u > 0.74 ? 0.3 - ((u - 0.74) / 0.26) * 0.42 : 0.3 + clamp((0.74 - u) / 0.38) ** 1.35 * 0.72)

  // Flukes, behind the body
  const tail = spine(0)
  const fluke = size * 0.15
  const tilt = Math.cos(t * 1.25) * 0.16
  for (const [slope, color] of [[0.34 - tilt, FLANK], [-0.5 - tilt, SKIN]] as const) {
    for (let i = 0; i < fluke; i++) {
      const k = i / fluke
      const thick = Math.max(1, size * 0.042 * taper(k))
      const fx = x + size * 0.035 - i
      const fy = tail + i * slope * (0.45 + k * 0.75)
      rect(out, fx, fy - thick / 2, 1, thick, color)
      if (slope < 0) rect(out, fx, fy - thick / 2, 1, 1, BACK)
    }
  }

  for (let i = 0; i <= size; i++) {
    const u = i / size
    const mid = Math.round(spine(u))
    const up = Math.round(above(u))
    const down = Math.round(below(u))
    const edge = jaw(u)
    for (let d = -up; d <= down; d++) {
      const k = d < 0 ? d / up : d / down
      const grain = (dither(i, d + 64) - 0.5) * 0.34
      let color = k + grain < -0.52 ? BACK : k + grain < 0.16 ? SKIN : FLANK
      if (k >= edge) color = k + grain > 0.74 ? THROAT_SHADE : THROAT
      dot(out, x + i, mid + d, color)
    }
    // Sunlight from the surface catches the top of the back
    if (u > 0.06 && u < 0.97) dot(out, x + i, mid - up, mix(BACK, RIM, clamp(0.25 + u)))
    if (u > 0.74) dot(out, x + i, mid + edge * (edge < 0 ? up : down), INK)
    // The grooves follow the curve of the throat
    for (let g = 1; g <= 4; g++) {
      const k = 0.3 + g * 0.15
      if (k > edge + 0.07 && u < 0.965 - g * 0.012) dot(out, x + i, mid + k * down, GROOVE)
    }
  }

  // Half asleep: the eye is a small curve above the corner of the mouth
  const ex = x + Math.round(size * 0.765)
  const ey = Math.round(spine(0.765) + size * 0.002)
  if (size > 100) {
    rect(out, ex, ey, 1, 1, THROAT)
    rect(out, ex + 1, ey + 1, 2, 1, THROAT)
    rect(out, ex + 3, ey, 1, 1, THROAT)
  } else rect(out, ex, ey, 2, 1, THROAT)

  // Long pectoral fin, rooted under the flank and folding with each beat
  const flap = Math.sin(t * 1.25 + 0.6) * 0.2
  const reach = size * 0.25
  for (let i = 0; i < reach; i++) {
    const k = i / reach
    // Rounded at the root, so it grows out of the dark flank
    const thick = Math.max(1, size * 0.064 * taper(k) * Math.sqrt(Math.min(1, (i + 1) / (size * 0.05))))
    const fx = x + size * 0.665 - i * 0.8
    const fy = spine(0.665) + size * 0.034 + i * (0.56 + flap) + k * k * size * 0.02
    rect(out, fx, fy - thick / 2, 1, thick, FLANK)
    if (k > 0.14) {
      rect(out, fx, fy - thick / 2, 1, 1, BACK)
      rect(out, fx, fy + thick / 2, 1, 1, THROAT_SHADE)
    }
  }
}

export const createOcean: SceneFactory = (w, h) => {
  const bed = Math.round(h * 0.8)
  const back = createPixels(w, h)
  gradient(back, 0, h, ['#7fd3cf', '#3fa3b5', '#1f7397', '#124f78', '#0a3357', '#061e3a', '#040f22'], 22)
  glow(back, w * 0.56, -10, w * 0.5, h * 0.42, hex('#e4fff2'), 0.6)

  const front = createPixels(w, h)
  terrain(front, (x) => bed - 8 - noise(x / 52, 0, 4) * 26 - noise(x / 13, 0, 5) * 6, h, hex('#0a2a47'))
  terrain(front, (x) => bed + 8 - noise(x / 37, 0, 14) * 24 - noise(x / 9, 0, 15) * 5, h, (x, y, top) =>
    clamp((y - top) / 40) * 1.1 > dither(x, y) ? hex('#030b18') : hex('#061a30'),
  )

  const rng = createRng(12)
  const kelp = Array.from({ length: Math.round(w / 15) }, () => {
    const side = rng()
    // Thick at both sides, clear in the middle
    const x = side < 0.5 ? side ** 1.5 * w : w - (1 - side) ** 1.5 * w
    return { x, height: 26 + rng() * 52 + Math.abs(x / w - 0.5) * 44, phase: rng() * 6 }
  })
  const bubbles = Array.from({ length: 26 }, () => ({ x: rng(), y: rng(), speed: 5 + rng() * 9, big: rng() < 0.3 }))
  const fish = Array.from({ length: 15 }, () => ({ dx: rng() * 58, dy: (rng() - 0.5) * 30, phase: rng() * 6 }))
  const size = Math.round(clamp(w * 0.46, 118, 190))

  return {
    paint(out, t, { storm }) {
      out.data.set(back.data)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#e6fbff'), h * 0.5)
      // Shafts of sunlight that swing with the surface
      for (let i = 0; i < 6; i++) {
        const x0 = w * (0.12 + i * 0.17) + Math.sin(t * 0.13 + i * 1.7) * 14
        const lean = (x0 - w * 0.56) * 0.5 + Math.sin(t * 0.1 + i) * 8
        const strength = 0.15 + Math.sin(t * 0.27 + i * 2.3) * 0.06
        const depth = h * (0.56 + (i % 3) * 0.08)
        for (let y = 0; y < depth; y++) {
          const k = y / depth
          const half = 5 + (i % 2) * 4 + k * 15
          const cx = x0 + lean * k
          for (let x = Math.round(cx - half); x <= cx + half; x++) {
            const level = Math.floor((1 - k) * 4 + dither(x, y)) / 4
            if (level > 0) tint(out, x, y, hex('#d9fff0'), strength * level)
          }
        }
      }

      // A school of small fish, far behind
      const school = ((t * 7 + w * 0.2) % (w + 120)) - 70
      for (const { dx, dy, phase } of fish) {
        const fx = w - school - dx + Math.sin(t * 0.8 + phase) * 2
        const fy = h * 0.27 + dy * 0.8 + Math.sin(t * 0.6 + phase) * 2
        rect(out, fx, fy, 4, 1, hex('#1e6484'))
        rect(out, fx + 1, fy + 1, 2, 1, hex('#1e6484'))
        rect(out, fx + 4 + (Math.floor(t * 4 + phase) % 2), fy - 1, 1, 2, hex('#1e6484'))
      }

      const loop = w + size * 1.9
      const swim = ((t * 6 + w * 0.3 + size * 1.1) % loop) - size * 1.1
      const bob = Math.sin(t * 0.3) * 4
      paintWhale(out, swim - size * 0.34, h * 0.56 + bob * 0.6 + 8, Math.round(size * 0.42), t * 1.3 + 2)
      paintWhale(out, swim, h * 0.42 + bob, size, t)

      overlay(out, front)
      for (const { x, height, phase } of kelp) {
        for (let i = 0; i < height; i++) {
          const k = i / height
          const kx = x + Math.sin(t * 0.55 + phase + k * 3.4) * k * 7
          const ky = bed + 10 - i
          rect(out, kx, ky, 2, 1, hex('#051527'))
          if (i % 7 < 3) rect(out, i % 14 < 7 ? kx + 2 : kx - 3 + (i % 7), ky, 4 - (i % 7), 1, hex('#08203a'))
        }
      }
      for (const { x, y, speed, big } of bubbles) {
        const by = h - ((y * h + t * speed) % h)
        const px = x * w + Math.sin(t * 0.9 + y * 20) * 3
        tint(out, px, by, hex('#dcfff8'), 0.5)
        if (big) {
          tint(out, px + 1, by - 1, hex('#dcfff8'), 0.5)
          tint(out, px - 1, by - 1, hex('#dcfff8'), 0.3)
          tint(out, px, by - 2, hex('#dcfff8'), 0.3)
        }
      }
    },
  }
}
