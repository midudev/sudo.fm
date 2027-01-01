/** Globos: hot-air balloons drifting over a misty valley at first light. */
import {
  blit,
  clamp,
  createClouds,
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
  scroll,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { pine } from './props.ts'
import { line } from './shapes.ts'

const SHADE = hex('#4a2f5e')
const SUNLIT = hex('#fff0cf')

/** An envelope of eight gores in two colors with a zigzag belt, and its basket. */
const createBalloon = (radius: number, a: Color, b: Color, belt: Color): Pixels => {
  const p = createPixels(radius * 2 + 3, Math.ceil(radius * 3.1) + 4)
  const cx = radius + 1
  const cy = radius + 1
  const neck = radius * 1.42
  for (let v = -radius; v <= neck; v++) {
    const half = v <= radius * 0.5 ? Math.sqrt(radius * radius - v * v) : radius * 0.866 - (v - radius * 0.5) * 0.62
    for (let u = -Math.round(half); u <= half; u++) {
      const turn = Math.asin(clamp(u / (half + 0.5), -1, 1)) / Math.PI + 0.5
      const gore = Math.floor(turn * 7)
      const zigzag = Math.abs(((turn * 7) % 1) - 0.5) * radius * 0.28
      const inBelt = v > -radius * 0.12 + zigzag && v < radius * 0.14 + zigzag
      let color = inBelt ? belt : gore % 2 === 0 ? a : b
      const light = (0.5 - turn) * 1.1 - (v / radius) * 0.28
      if (light < -0.1) color = mix(color, SHADE, Math.floor(clamp(-light * 1.25) * 4 + dither(u + 64, v + 64)) * 0.17)
      if (light > 0.38) color = mix(color, SUNLIT, Math.floor((light - 0.38) * 5 + dither(u + 64, v + 64)) * 0.3)
      rect(p, cx + u, cy + v, 1, 1, color)
    }
  }
  const basket = Math.max(3, Math.round(radius * 0.34))
  const by = Math.round(cy + radius * 1.78)
  const mouth = radius * 0.24
  line(p, cx - mouth, cy + neck, cx - basket / 2, by, 1, SHADE)
  line(p, cx + mouth, cy + neck, cx + basket / 2, by, 1, SHADE)
  rect(p, cx - basket / 2, by, basket + 1, Math.max(3, basket * 0.75), hex('#8a5a3c'))
  rect(p, cx - basket / 2, by, basket + 1, 1, hex('#c98d58'))
  return p
}

export const createBalloons: SceneFactory = (w, h) => {
  const size = Math.min(w, h)
  const horizon = Math.round(h * 0.7)
  const sunX = Math.round(w * 0.3)
  const sunY = horizon - Math.round(size * 0.1)

  const sky = createPixels(w, h)
  gradient(sky, 0, horizon + 10, ['#3d4a80', '#6470a6', '#9a8fbd', '#d6a3b6', '#f6bd9f', '#ffdca6'], 20)
  glow(sky, sunX, sunY, 150, 90, hex('#fff2c8'), 0.6)
  disc(sky, sunX, sunY, Math.round(size * 0.055), hex('#fffbe6'))
  const clouds = createClouds(w, Math.round(horizon * 0.5), 29, 0.32, (y, density) =>
    mix(density > 0.06 ? hex('#e9b6c0') : hex('#b9a3c8'), hex('#ffe2c0'), y / horizon),
  )

  // Four ridges, each one darker and closer, with mist pooling in between
  const ridges = [
    { top: horizon - 8, rise: 34, scale: 62, seed: 3, color: '#b48cad', mist: '#f3c2ae' },
    { top: horizon + 2, rise: 30, scale: 44, seed: 9, color: '#83699a', mist: '#d9a5ac' },
    { top: horizon + 15, rise: 26, scale: 35, seed: 21, color: '#51477a', mist: '#9a7a9e' },
  ].map(({ top, rise, scale, seed, color, mist }) => {
    const layer = createPixels(w, h)
    terrain(layer, (x) => top - noise(x / scale, 0, seed) * rise - noise(x / 9, 0, seed + 1) * 3, h, (x, y, edge) => {
      const fog = clamp((y - edge - 5) / 26)
      return mix(hex(color), hex(mist), Math.floor(fog * 6 + dither(x, y)) / 7)
    })
    return layer
  })
  const front = createPixels(w, h)
  const crest = (x: number) => horizon + 30 - noise(x / 58, 0, 41) * 22
  terrain(front, crest, h, (x, y, top) => (clamp((y - top) / 34) * 1.2 > dither(x, y) ? hex('#17152f') : hex('#2b2750')))
  const rng = createRng(18)
  for (let x = 2; x < w; x += 4 + Math.floor(rng() * 15)) pine(front, x, Math.round(crest(x)) + 2, 10 + Math.round(rng() * 14), hex('#211e42'))

  const fleet = [
    { at: 0.09, y: 0.5, r: 0.04, colors: ['#7f6fa8', '#c9a5bf', '#f0c9b0'], drift: 0.35, layer: 0 },
    { at: 0.52, y: 0.44, r: 0.05, colors: ['#5f8fa8', '#d9d2c4', '#e59a7c'], drift: 0.45, layer: 0 },
    { at: 0.86, y: 0.52, r: 0.066, colors: ['#d9a441', '#8c4a6b', '#fbe3b2'], drift: 0.6, layer: 1 },
    { at: 0.2, y: 0.24, r: 0.1, colors: ['#3f9a98', '#f4e2c0', '#e2674f'], drift: 0.8, layer: 2 },
    { at: 0.68, y: 0.3, r: 0.158, colors: ['#d9503f', '#fbe6c4', '#3a4f86'], drift: 1, layer: 2 },
  ].map(({ colors, r, ...rest }, i) => {
    const radius = Math.round(size * r)
    return { ...rest, i, radius, art: createBalloon(radius, hex(colors[0]!), hex(colors[1]!), hex(colors[2]!)) }
  })

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      scroll(out, clouds, Math.round(horizon * 0.34), t * 0.8)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#fff6f0'), horizon)
      ridges.forEach((ridge, depth) => {
        for (const { at, y, radius, art, drift, layer, i } of fleet) {
          if (layer !== depth) continue
          const span = w + radius * 4
          const x = ((at * w + radius * 2 + t * drift) % span) - radius * 2
          const float = Math.sin(t * 0.22 + i * 1.9) * (2 + radius * 0.1)
          const top = y * h - radius + float
          blit(out, art, x - radius - 1, top - 1)
          // The burner lights up the mouth for a moment
          if ((t + i * 4.3) % 15 < 1.7) {
            const mouth = top + radius * 2.44
            rect(out, x, mouth + 1, Math.max(1, radius / 12), Math.max(2, radius / 6), hex('#ffe9a6'))
            for (let dy = -radius; dy < 0; dy++) {
              const half = radius * 0.24 - dy * 0.42
              for (let dx = -half; dx <= half; dx++) {
                if ((1 + dy / radius) * 0.8 > dither(x + dx, mouth + dy)) tint(out, x + dx, mouth + dy, hex('#ffd98a'), 0.34)
              }
            }
          }
        }
        overlay(out, ridge)
      })
      // Mist creeping along the valley floor
      for (let y = horizon + 4; y < horizon + 30; y++) {
        const k = 1 - Math.abs(y - horizon - 17) / 13
        for (let x = 0; x < w; x++) {
          const n = noise(x / 46 - t * 0.06, y / 7, 61)
          if (n * k > 0.3 + dither(x, y) * 0.2) tint(out, x, y, hex('#f0c0b4'), 0.3)
        }
      }
      overlay(out, front)
      // A few birds
      for (let i = 0; i < 5; i++) {
        const x = ((t * 5 + i * 9 + w * 0.3) % (w * 1.7)) - 20
        const y = h * 0.2 + Math.abs(i - 2) * 4 + Math.sin(t * 0.4 + i) * 2
        const wing = Math.sin(t * 5 + i * 1.3) > 0 ? -1 : 1
        rect(out, x, y, 1, 1, SHADE)
        rect(out, x - 2, y + wing, 2, 1, SHADE)
        rect(out, x + 1, y + wing, 2, 1, SHADE)
      }
      paintRain(out, t, Math.max(rain, storm), hex('#fff0ea'))
    },
  }
}
