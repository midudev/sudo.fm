/**
 * A tiny software framebuffer for the pixel-art scenes: no canvas, no DOM.
 *
 * Every scene is a pure function of (size, time, weather), so it renders the
 * same in the browser, in a thumbnail and in the tests. Colors are packed as
 * 0xAABBGGRR, which is what ImageData stores on little-endian machines, and 0
 * means "nothing here", so a buffer also works as a transparent layer.
 */
export interface Pixels {
  w: number
  h: number
  data: Uint32Array<ArrayBuffer>
}

export type Color = number

export interface Weather {
  rain: number
  storm: number
}

export interface Scene {
  /** Paints the whole frame at `t` seconds. */
  paint: (out: Pixels, t: number, weather: Weather) => void
}

export type SceneFactory = (w: number, h: number) => Scene

export const createPixels = (w: number, h: number): Pixels => ({ w, h, data: new Uint32Array(w * h) })

/** Scenes ask for the same few colors thousands of times while they are built. */
const parsed = new Map<string, Color>()

/** '#rrggbb' to a packed color. */
export const hex = (value: string): Color => {
  const known = parsed.get(value)
  if (known !== undefined) return known
  const n = Number.parseInt(value.slice(1), 16)
  const color = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0
  parsed.set(value, color)
  return color
}

export const mix = (a: Color, b: Color, amount: number): Color => {
  const k = amount <= 0 ? 0 : amount >= 1 ? 256 : Math.round(amount * 256)
  const rb = (((a & 0xff00ff) * (256 - k) + (b & 0xff00ff) * k) >>> 8) & 0xff00ff
  const g = (((a & 0xff00) * (256 - k) + (b & 0xff00) * k) >>> 8) & 0xff00
  return (0xff000000 | rb | g) >>> 0
}

export const clamp = (v: number, min = 0, max = 1): number => (v < min ? min : v > max ? max : v)

/** Deterministic random numbers, so a scene looks the same on every visit. */
export const createRng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hash2 = (x: number, y: number, seed: number): number => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

const smooth = (t: number): number => t * t * (3 - 2 * t)

/** Value noise in [0, 1]. `periodX` makes it tile horizontally. */
export const noise = (x: number, y: number, seed: number, periodX = 0): number => {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = smooth(x - xi)
  const fy = smooth(y - yi)
  let x0 = xi
  let x1 = xi + 1
  if (periodX > 0) {
    x0 = ((x0 % periodX) + periodX) % periodX
    x1 = ((x1 % periodX) + periodX) % periodX
  }
  const top = hash2(x0, yi, seed) * (1 - fx) + hash2(x1, yi, seed) * fx
  const bottom = hash2(x0, yi + 1, seed) * (1 - fx) + hash2(x1, yi + 1, seed) * fx
  return top * (1 - fy) + bottom * fy
}

/** 8×8 Bayer thresholds in (0, 1). */
const BAYER = Float64Array.from({ length: 64 }, (_, i) => {
  const x = i & 7
  const y = i >> 3
  let v = 0
  for (let bit = 0; bit < 3; bit++) {
    const bx = (x >> bit) & 1
    const by = (y >> bit) & 1
    v |= ((bx ^ by) << (5 - bit * 2)) | (by << (4 - bit * 2))
  }
  return (v + 0.5) / 64
})

export const dither = (x: number, y: number): number => BAYER[((y & 7) << 3) | (x & 7)]!

/** How much of the crossfade each pixel spends changing. 0 would be a hard dissolve. */
const SOFTNESS = 0.6
const CROSSFADE_LEVELS = new Float64Array(64)

/** Blends `next` over `out`. Pixels start in dither order, and each one melts instead of popping. */
export const crossfade = (out: Pixels, next: Pixels, progress: number): void => {
  const reach = progress * (1 + SOFTNESS)
  for (let i = 0; i < 64; i++) CROSSFADE_LEVELS[i] = clamp((reach - BAYER[i]!) / SOFTNESS)
  const { w, h, data } = out
  const src = next.data
  for (let y = 0, i = 0; y < h; y++) {
    const row = (y & 7) << 3
    for (let x = 0; x < w; x++, i++) {
      const level = CROSSFADE_LEVELS[row | (x & 7)]!
      if (level === 0) continue
      data[i] = level === 1 ? src[i]! : mix(data[i]!, src[i]!, level)
    }
  }
}

export const dot = (p: Pixels, x: number, y: number, color: Color): void => {
  const px = Math.round(x)
  const py = Math.round(y)
  if (px < 0 || py < 0 || px >= p.w || py >= p.h) return
  p.data[py * p.w + px] = color
}

export const tint = (p: Pixels, x: number, y: number, color: Color, amount: number): void => {
  const px = Math.round(x)
  const py = Math.round(y)
  if (px < 0 || py < 0 || px >= p.w || py >= p.h) return
  const i = py * p.w + px
  p.data[i] = mix(p.data[i]!, color, amount)
}

export const rect = (p: Pixels, x: number, y: number, w: number, h: number, color: Color): void => {
  const rx = Math.round(x)
  const ry = Math.round(y)
  const x0 = rx < 0 ? 0 : rx
  const y0 = ry < 0 ? 0 : ry
  const x1 = Math.min(p.w, rx + Math.round(w))
  const y1 = Math.min(p.h, ry + Math.round(h))
  if (x1 <= x0 || y1 <= y0) return
  const { w: pw, data } = p
  for (let py = y0; py < y1; py++) data.fill(color, py * pw + x0, py * pw + x1)
}

export const disc = (p: Pixels, cx: number, cy: number, r: number, color: Color): void => {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt((r + 0.35) ** 2 - dy * dy))
    rect(p, cx - half, cy + dy, half * 2 + 1, 1, color)
  }
}

/** Soft light: a dithered falloff that only tints what is already there. */
export const glow = (
  p: Pixels,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: Color,
  strength: number,
  top = 0,
  bottom = p.h,
): void => {
  const bands = 7
  const y0 = Math.max(top, Math.floor(cy - ry))
  const y1 = Math.min(bottom, Math.ceil(cy + ry))
  const x0 = Math.max(0, Math.floor(cx - rx))
  const x1 = Math.min(p.w, Math.ceil(cx + rx))
  const { w, data } = p
  for (let y = y0; y < y1; y++) {
    const dy = ((y - cy) / ry) ** 2
    if (dy >= 1) continue
    const row = y * w
    const bayerRow = (y & 7) << 3
    for (let x = x0; x < x1; x++) {
      const dx = (x - cx) / rx
      // Half of the box is outside the ellipse: out before the square root.
      const squared = dx * dx + dy
      if (squared >= 1) continue
      const level = Math.floor((1 - Math.sqrt(squared)) * bands + BAYER[bayerRow | (x & 7)]!) / bands
      if (level <= 0) continue
      const i = row + x
      const under = data[i]!
      if (under !== 0) data[i] = mix(under, color, strength * level * level)
    }
  }
}

/** A `glow` whose falloff is worked out once, for big lights that change every frame. */
export const bakeGlow = (w: number, h: number, cx: number, cy: number, rx: number, ry: number, top = 0) => {
  const mask = createPixels(w, h)
  mask.data.fill(hex('#000000'))
  glow(mask, cx, cy, rx, ry, hex('#ffffff'), 1, top)
  const { data } = mask
  let lit = 0
  for (let i = 0; i < data.length; i++) if ((data[i]! & 0xff) !== 0) lit++
  const index = new Uint32Array(lit)
  const level = new Float64Array(lit)
  for (let i = 0, k = 0; i < data.length; i++) {
    const value = data[i]! & 0xff
    if (value === 0) continue
    index[k] = i
    level[k++] = value / 255
  }
  return (out: Pixels, color: Color, strength: number): void => {
    const pixels = out.data
    for (let i = 0; i < lit; i++) {
      const at = index[i]!
      pixels[at] = mix(pixels[at]!, color, strength * level[i]!)
    }
  }
}

/** Vertical gradient through `stops`, quantized to `steps` tones and dithered between them. */
export const gradient = (
  p: Pixels,
  y0: number,
  y1: number,
  stops: readonly string[],
  steps = stops.length * 3,
): void => {
  const colors = stops.map(hex)
  const ramp = Array.from({ length: steps }, (_, i) => {
    const at = (i / (steps - 1)) * (colors.length - 1)
    const k = Math.min(colors.length - 2, Math.floor(at))
    return mix(colors[k]!, colors[k + 1]!, at - k)
  })
  const from = Math.max(0, Math.round(y0))
  const to = Math.min(p.h, Math.round(y1))
  const { w, data } = p
  for (let y = from; y < to; y++) {
    const at = clamp((y - y0) / Math.max(1, y1 - y0 - 1)) * (steps - 1)
    const k = Math.floor(at)
    const f = at - k
    const a = ramp[k]!
    const b = ramp[Math.min(steps - 1, k + 1)]!
    const row = y * w
    const bayerRow = (y & 7) << 3
    for (let x = 0; x < w; x++) data[row + x] = f > BAYER[bayerRow | (x & 7)]! ? b : a
  }
}

/** Fills each column from `topAt(x)` down to `bottom`. */
export const terrain = (
  p: Pixels,
  topAt: (x: number) => number,
  bottom: number,
  color: Color | ((x: number, y: number, top: number) => Color),
): void => {
  for (let x = 0; x < p.w; x++) {
    const top = Math.round(topAt(x))
    for (let y = Math.max(0, top); y < Math.min(p.h, bottom); y++) {
      p.data[y * p.w + x] = typeof color === 'number' ? color : color(x, y, top)
    }
  }
}

/** Draws an ASCII bitmap; any character missing from `palette` is transparent. */
export const sprite = (
  p: Pixels,
  x: number,
  y: number,
  rows: readonly string[],
  palette: Readonly<Record<string, Color>>,
): void => {
  const ox = Math.round(x)
  const oy = Math.round(y)
  const { w, h, data } = p
  for (let dy = 0; dy < rows.length; dy++) {
    const py = oy + dy
    if (py < 0 || py >= h) continue
    const row = rows[dy]!
    const offset = py * w
    for (let dx = 0; dx < row.length; dx++) {
      const px = ox + dx
      if (px < 0 || px >= w) continue
      const color = palette[row[dx]!]
      if (color !== undefined) data[offset + px] = color
    }
  }
}

/** Composites a same-size layer over `out`, skipping its empty pixels. */
export const overlay = (out: Pixels, layer: Pixels): void => {
  const { data } = layer
  const target = out.data
  for (let i = 0; i < data.length; i++) {
    const color = data[i]!
    if (color !== 0) target[i] = color
  }
}

/** Paints a small layer with its top left corner at (x, y). */
export const blit = (out: Pixels, layer: Pixels, x: number, y: number): void => {
  const left = Math.round(x)
  const top = Math.round(y)
  for (let sy = Math.max(0, -top); sy < layer.h && sy + top < out.h; sy++) {
    for (let sx = Math.max(0, -left); sx < layer.w && sx + left < out.w; sx++) {
      const color = layer.data[sy * layer.w + sx]!
      if (color !== 0) out.data[(sy + top) * out.w + sx + left] = color
    }
  }
}

/** Composites a horizontally tiling strip at `top`, scrolled by `offset` pixels. */
export const scroll = (out: Pixels, strip: Pixels, top: number, offset: number): void => {
  const shift = ((Math.floor(offset) % strip.w) + strip.w) % strip.w
  for (let y = 0; y < strip.h; y++) {
    const oy = y + top
    if (oy < 0 || oy >= out.h) continue
    for (let x = 0; x < out.w; x++) {
      const color = strip.data[y * strip.w + ((x + shift) % strip.w)]!
      if (color !== 0) out.data[oy * out.w + x] = color
    }
  }
}

/** A tiling strip of long thin clouds, to be moved with `scroll`. */
export const createClouds = (
  w: number,
  h: number,
  seed: number,
  cover: number,
  colorAt: (y: number, density: number) => Color,
): Pixels => {
  const scale = 96
  const period = Math.max(3, Math.round((w * 1.3) / scale))
  const strip = createPixels(period * scale, h)
  for (let y = 0; y < h; y++) {
    const fade = 0.6 + Math.sin((y / h) * Math.PI) * 0.4
    for (let x = 0; x < strip.w; x++) {
      const n = noise(x / scale, y / 7, seed, period) * 0.7 + noise((x * 3) / scale, y / 4, seed + 1, period * 3) * 0.3
      const density = n * fade + (dither(x, y) - 0.5) * 0.012 - (1 - cover)
      if (density > 0) strip.data[y * strip.w + x] = colorAt(y, density)
    }
  }
  return strip
}

/**
 * Mirrors everything above `line` onto the rows below it: wet streets, lakes.
 * Ripples shift each row and the image sinks into `depth` as it goes down.
 */
export const reflect = (
  out: Pixels,
  line: number,
  t: number,
  depth: Color,
  { near = 0.42, far = 0.98, sway = 1 }: { near?: number; far?: number; sway?: number } = {},
): void => {
  const { w, h, data } = out
  const span = (h - line) * 0.9
  const maxX = w - 1
  for (let y = line; y < h; y++) {
    const d = y - line
    const source = Math.max(0, line - 1 - Math.round(d * 0.95))
    const ripple = Math.sin(y * 0.9 + t * 1.3) * 0.9 + Math.sin(y * 0.37 - t * 0.8) * (0.6 + d * 0.035)
    const shift = Math.round(ripple * sway)
    const fade10 = (near + clamp(d / span) * (far - near) + (Math.sin(y * 1.7) > 0.8 ? 0.08 : 0)) * 10
    const row = y * w
    const srcRow = source * w
    const bayerRow = (y & 7) << 3
    for (let x = 0; x < w; x++) {
      const sx = x + shift
      const from = data[srcRow + (sx < 0 ? 0 : sx > maxX ? maxX : sx)]!
      data[row + x] = mix(from, depth, Math.floor(fade10 + BAYER[bayerRow | (x & 7)]! * 0.8) / 10)
    }
  }
}

export interface Star {
  x: number
  y: number
  phase: number
  bright: boolean
}

export const createStars = (w: number, h: number, seed: number, density = 1): Star[] => {
  const rng = createRng(seed)
  const count = Math.round(((w * h) / 900) * density)
  return Array.from({ length: count }, () => ({
    x: Math.floor(rng() * w),
    y: Math.floor(rng() ** 1.5 * h),
    phase: rng() * 40,
    bright: rng() < 0.18,
  }))
}

/** Stars mostly hold still; each one dims for a moment every half minute or so. */
export const paintStars = (out: Pixels, stars: readonly Star[], t: number, color: Color): void => {
  for (const star of stars) {
    const dim = (t + star.phase) % 31 < 1.2
    tint(out, star.x, star.y, color, (star.bright ? 0.9 : 0.42) * (dim ? 0.4 : 1))
  }
}

const DROPS = (() => {
  const rng = createRng(77)
  return Array.from({ length: 420 }, () => ({ x: rng(), y: rng(), speed: 150 + rng() * 90, len: 3 + Math.floor(rng() * 4) }))
})()

/** Thin slanted rain over the area above `bottom`. */
export const paintRain = (out: Pixels, t: number, amount: number, color: Color, bottom = out.h, slant = 0.16): void => {
  if (amount <= 0) return
  const count = Math.min(DROPS.length, Math.round(((out.w * bottom) / 520) * clamp(amount, 0.2, 1)))
  for (let i = 0; i < count; i++) {
    const drop = DROPS[i]!
    const fall = (drop.y * bottom + t * drop.speed) % (bottom + drop.len)
    const x = (((drop.x * out.w - fall * slant) % out.w) + out.w) % out.w
    for (let k = 0; k < drop.len; k++) {
      const y = fall - k
      if (y < bottom) tint(out, x + k * slant, y, color, i % 3 === 0 ? 0.42 : 0.24)
    }
  }
}

/** Distant, silent lightning: a slow double pulse every 19 s, never a strobe. */
export const lightning = (t: number, storm: number): number => {
  if (storm <= 0) return 0
  const phase = t % 19
  if (phase > 1.6) return 0
  const pulse = Math.max(0, 1 - Math.abs(phase - 0.3) / 0.3, 0.6 - Math.abs(phase - 1) / 0.9)
  return pulse * clamp(0.5 + storm * 0.5)
}

/** Brightens every sky pixel above `bottom`. */
export const paintFlash = (out: Pixels, amount: number, color: Color, bottom = out.h): void => {
  if (amount <= 0) return
  const end = Math.min(out.data.length, Math.round(bottom) * out.w)
  for (let i = 0; i < end; i++) out.data[i] = mix(out.data[i]!, color, amount)
}
