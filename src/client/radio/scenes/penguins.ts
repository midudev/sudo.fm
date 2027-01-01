/** Antártida: the penguins have come to see what the scientist is up to. */
import {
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
  reflect,
  scroll,
  terrain,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { scaledPen } from './scaledPen.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#1a2038')
const SNOW = hex('#fbfcff')
const BLUE = hex('#a9c8e6')
const COAT = hex('#2b3655')
const COAT_LIGHT = hex('#4a5a85')
const BELLY = hex('#fff8ea')
const GOLD = hex('#ffb43f')
const RED = hex('#d8443f')

const paintFootprint = (out: Pixels, x: number, y: number, half: number) => {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -half; dx <= half; dx++) if (Math.abs(dx) + Math.abs(dy) * half * 0.35 <= half) tint(out, x + dx + 3, y + dy, hex('#5a7fb5'), 0.45)
  }
}

interface Mood {
  /** Steps taken, for the waddle; null stands still. */
  walk?: number | null
  /** Flippers up. */
  flap?: number
  /** Chin up, from 0 to 1. */
  look?: number
}

/** An emperor penguin, 36 units tall. */
const paintPenguin = (out: Pixels, x: number, y: number, scale: number, facing: 1 | -1, t: number, { walk = null, flap = 0, look = 0 }: Mood = {}) => {
  const step = walk === null ? 0 : Math.sin(walk)
  const p = scaledPen(out, x, y, scale, facing, step * 0.07)
  paintFootprint(out, x, y, Math.round(9 * scale))
  for (const [u, lift] of [[-4, Math.max(0, step)], [4, Math.max(0, -step)]] as const) {
    p.ellipse(u + 1, -1 - lift * 2, 4, 1.4, hex('#5a4a55'))
    p.ellipse(u + 2, -1.6 - lift * 2, 2.6, 0.8, hex('#8a6a5f'))
  }
  // Far flipper, tail, back and belly
  p.poly([[6, -24], [11 + flap * 4, -12 - flap * 9], [8 + flap * 3, -9 - flap * 8], [5, -14]], COAT)
  p.poly([[-7, -6], [-12, -1], [-5, -2]], COAT)
  p.ellipse(0, -15, 9.6, 14, COAT)
  p.ellipse(0, -9, 9.8, 8, COAT)
  p.ellipse(2.4, -14, 7, 12.4, BELLY)
  p.ellipse(2.4, -8, 7.2, 6.8, BELLY)
  p.ellipse(-0.6, -4.4, 5.6, 2.2, hex('#d3dcea'))
  p.ellipse(3, -24, 5, 2.6, hex('#ffe6a8'))
  p.line(-8, -20, -9, -9, 1, COAT_LIGHT)
  // Near flipper
  p.poly([[-5, -25], [-1, -23], [-5 - flap * 8, -8 - flap * 9], [-9 - flap * 8, -8 - flap * 10], [-9 - flap * 2, -17 - flap * 3]], COAT)
  p.line(-6 - flap * 2, -22, -8 - flap * 8, -10 - flap * 9, 1, COAT_LIGHT)

  // Head
  const v = -31 - look
  p.ellipse(1.4, v, 6.4, 5.8, COAT)
  p.ellipse(0, v + 4, 6, 4, COAT)
  p.ellipse(-1.4, v + 3, 2.6, 3, GOLD)
  p.ellipse(1, v + 6, 3.2, 1.4, hex('#ffd98a'))
  p.line(-2, v - 4.6, 3, v - 5.4, 1, COAT_LIGHT)
  p.poly([[6.4, v - 1.8], [13.6, v + 0.6 - look * 3.6], [13.4, v + 1.8 - look * 3.6], [6.6, v + 2.6]], INK)
  p.line(7, v + 1.8, 12, v + 1.7 - look * 2.6, 1, hex('#ff9a4a'))
  const blink = (t + x * 0.37) % 5.1 < 0.17
  if (blink) p.dot(2.6, v - 0.6, 3.4, 1, hex('#8fa0c6'))
  else {
    p.ellipse(3.4, v - 0.8, 2.1, 2.3, hex('#ffffff'))
    p.dot(3, v - 2 - look * 0.5, 2, 2.7, INK)
    if (scale > 0.9) p.dot(3, v - 2 - look * 0.5, 0.9, 0.9, hex('#ffffff'))
  }
}

/** A chick: a ball of grey down with a white mask. 21 units tall. */
const paintChick = (out: Pixels, x: number, y: number, scale: number, facing: 1 | -1, t: number, flap: number) => {
  const p = scaledPen(out, x, y, scale, facing)
  const down = hex('#a3b0c6')
  const light = hex('#cfd8e6')
  const dark = hex('#7484a3')
  paintFootprint(out, x, y, Math.round(7 * scale))
  for (const u of [-3, 3]) p.ellipse(u + 1, -0.8, 2.8, 1, hex('#5a4a55'))
  p.ellipse(0, -7, 7.6, 7, down)
  p.ellipse(1.6, -6.4, 5.4, 5.4, light)
  for (let i = 0; i < 9; i++) p.dot(-6 + ((i * 5) % 12), -11 + ((i * 7) % 9), 1, 1, i % 2 === 0 ? dark : SNOW)
  for (const side of [-1, 1]) p.poly([[side * 5, -11], [side * (9 + flap * 3), -6 - flap * 5], [side * (7 + flap * 2), -4 - flap * 4], [side * 5, -6]], dark)
  // Big head, bigger eyes
  p.ellipse(0.6, -16.4, 6, 5.4, INK)
  p.ellipse(2, -15.4, 5, 4.4, SNOW)
  p.poly([[-2, -21], [5, -21], [3.4, -17.4], [1, -18.4]], INK)
  const blink = (t + x * 0.21) % 4.3 < 0.17
  for (const u of [-0.8, 4]) {
    if (blink) p.dot(u, -15.4, 2.4, 1, INK)
    else {
      p.dot(u, -17, 2.4, 3, INK)
      p.dot(u + 1.2, -17, 1, 1, SNOW)
    }
  }
  p.poly([[1.8, -14], [5.2, -14], [3.6, -11.6]], INK)
  p.dot(2.6, -14, 1.6, 1, hex('#ff9a4a'))
  for (const u of [-1.6, 6]) tint(out, x + u * scale * facing, y - 13 * scale, hex('#ff9a9a'), 0.6)
}

/** On its belly, having the time of its life. */
const paintSlider = (out: Pixels, x: number, y: number, scale: number, t: number) => {
  const p = scaledPen(out, x, y, scale, 1)
  const kick = Math.sin(t * 5)
  p.ellipse(-17, -7 + kick * 0.6, 3.4, 1.4, hex('#8a6a5f'))
  p.ellipse(-16, -4 - kick * 0.6, 3.4, 1.4, hex('#5a4a55'))
  p.ellipse(-1, -7, 15, 6.4, COAT)
  p.ellipse(2, -4.6, 14, 4.4, BELLY)
  p.ellipse(-3, -2, 10, 1.4, hex('#d3dcea'))
  p.line(-10, -12, 4, -13, 1, COAT_LIGHT)
  p.poly([[4, -10], [-10, -16 - kick], [-11, -13 - kick], [1, -6]], COAT)
  p.ellipse(13, -7, 3, 4, hex('#ffe6a8'))
  p.ellipse(16, -12, 6.2, 5.8, COAT)
  p.ellipse(13.4, -9, 2.6, 2.8, GOLD)
  p.poly([[21, -14], [28, -12.6], [21, -9.6]], INK)
  p.poly([[21, -10.6], [26.6, -9.4], [20.6, -8.4]], hex('#ff9a4a'))
  p.ellipse(18, -12.8, 2.1, 2.3, hex('#ffffff'))
  p.dot(17.6, -14, 2, 2.7, INK)
  p.dot(17.6, -14, 0.9, 0.9, hex('#ffffff'))
}

/** Orange parka, camera on its tripod. Faces left. `y` is the snow. */
const paintScientist = (out: Pixels, x: number, y: number, t: number) => {
  const p = scaledPen(out, x, y, 1, -1)
  const parka = hex('#f0853a')
  const shade = hex('#b9583a')
  const skin = hex('#d99a74')
  const bend = Math.sin(t * 0.4) > 0.2 ? 1 : 0
  paintFootprint(out, x, y, 13)
  paintFootprint(out, x - 21, y + 1, 10)
  // Tripod
  const cam = -40
  for (const [u, v] of [[14, 0], [21, 1], [28, 0]] as const) p.line(21, cam + 7, u, v, 1, INK)
  // Legs and boots
  p.line(-3, -22, -4, -5, 7, hex('#28304f'))
  p.line(3, -22, 4, -5, 7, hex('#39446b'))
  p.dot(-8, -5, 10, 5, hex('#4a3a45'))
  p.dot(1, -5, 10, 5, hex('#6a5260'))
  p.dot(1, -1, 10, 1, INK)
  // Parka
  p.poly([[-9, -17], [9, -17], [9, -33], [6 + bend, -42], [-4 + bend, -42], [-9, -36]], parka)
  p.poly([[-9, -17], [-4, -17], [-4, -40], [-9, -36]], shade)
  p.dot(-9, -24, 18, 2, hex('#fff0c0'))
  p.dot(4, -33, 4, 5, shade)
  p.line(2, -41, 3, -18, 1, shade)
  // Hood with its fur, and a happy face inside
  const hx = 1 + bend
  p.ellipse(hx - 2, -48, 8, 8, parka)
  p.ellipse(hx - 6, -47, 4, 6, shade)
  p.ellipse(hx + 2, -48, 6.4, 7.4, hex('#f6e9d6'))
  p.ellipse(hx + 3, -48, 4.4, 5.6, skin)
  p.dot(hx + 7, -48, 2, 2, skin)
  p.dot(hx - 1, -54, 9, 3, hex('#2f6f8f'))
  p.dot(hx, -54, 4, 1, hex('#8fd8ea'))
  p.dot(hx + 5, -49, 1, 2, INK)
  p.dot(hx + 3, -44, 3, 1, hex('#7a3a34'))
  p.dot(hx + 2, -45, 1, 1, hex('#7a3a34'))
  p.dot(hx + 1, -47, 2, 2, hex('#e08a72'))
  // Camera, and the arm that holds it
  p.dot(16, cam, 11, 8, hex('#3a4262'))
  p.dot(18, cam - 2, 5, 2, INK)
  p.dot(27, cam + 1, 5, 6, INK)
  p.dot(31, cam + 2, 1, 3, hex('#8fd8ea'))
  if (t % 3 < 1.5) p.dot(17, cam + 1, 1, 1, hex('#ff5a4a'))
  p.line(1, -37, 7, -31, 6, mix(parka, SNOW, 0.12))
  p.line(7, -31, 15, -35, 5, mix(parka, SNOW, 0.12))
  p.ellipse(16, -35, 2.4, 2.4, hex('#39446b'))
}

/** A red module on legs, with everything a winter needs. */
const paintStation = (p: Pixels, x: number, y: number) => {
  const wall = (dx: number, width: number, top: number) => {
    for (let v = -top; v < -15; v++) {
      const k = (v + top) / (top - 15)
      const inset = v < -top + 3 ? -top + 3 - v : v > -18 ? v + 18 : 0
      rect(p, x + dx + inset, y + v, width - inset * 2, 1, k < 0.1 ? hex('#ff8a6a') : k > 0.82 ? hex('#8f2f3f') : k > 0.66 ? hex('#b53a3f') : RED)
    }
    rect(p, x + dx + 3, y - top - 2, width - 6, 2, SNOW)
    rect(p, x + dx + 6, y - top - 3, width - 15, 1, SNOW)
  }
  for (const dx of [8, 40, 74, 108, 138]) {
    rect(p, x + dx, y - 16, 3, 16, hex('#5a6a92'))
    rect(p, x + dx - 2, y - 1, 7, 2, hex('#5a6a92'))
  }
  for (const dx of [8, 74, 108]) line(p, x + dx + 2, y - 15, x + dx + 30, y - 2, 1, hex('#7d90b8'))
  wall(0, 92, 43)
  wall(95, 56, 37)
  rect(p, x + 90, y - 32, 8, 14, hex('#8f9cba'))
  rect(p, x + 2, y - 27, 88, 2, SNOW)
  rect(p, x + 97, y - 24, 52, 2, SNOW)
  for (const dx of [32, 46, 60, 74, 106, 122, 136]) {
    rect(p, x + dx - 1, y - 38 + (dx > 90 ? 5 : 0), 10, 9, hex('#8f2f3f'))
    rect(p, x + dx, y - 37 + (dx > 90 ? 5 : 0), 8, 7, hex('#ffdf9c'))
    rect(p, x + dx, y - 37 + (dx > 90 ? 5 : 0), 8, 2, hex('#fff6d8'))
    rect(p, x + dx + 4, y - 37 + (dx > 90 ? 5 : 0), 1, 7, hex('#b9704f'))
  }
  // Door, porch and steps
  rect(p, x + 10, y - 38, 13, 22, hex('#f3ece6'))
  rect(p, x + 12, y - 36, 9, 20, hex('#3f5f92'))
  rect(p, x + 14, y - 33, 5, 5, hex('#ffdf9c'))
  rect(p, x + 2, y - 16, 24, 2, hex('#7d90b8'))
  for (let i = 0; i < 7; i++) rect(p, x - 1 - i * 2, y - 14 + i * 2, 5, 1, hex('#5a6a92'))
  line(p, x + 2, y - 26, x - 12, y - 11, 1, hex('#7d90b8'))
  line(p, x + 2, y - 26, x + 9, y - 26, 1, hex('#7d90b8'))
  // Dish and aerial on the roof
  rect(p, x + 66, y - 52, 2, 8, hex('#5a6a92'))
  ellipse(p, x + 64, y - 56, 6, 6, hex('#e6edf6'))
  ellipse(p, x + 66, y - 55, 5, 5, hex('#a9bcd8'))
  line(p, x + 64, y - 56, x + 58, y - 61, 1, hex('#5a6a92'))
  rect(p, x + 118, y - 62, 1, 24, hex('#5a6a92'))
  for (const dy of [60, 55, 50]) rect(p, x + 114, y - dy, 9, 1, hex('#5a6a92'))
}

/** Faceted ice: a lit side, a side in the shade and a glassy foot. */
const paintIceberg = (p: Pixels, x: number, base: number, width: number, tall: number, seed: number) => {
  const rng = createRng(seed)
  const peaks = Array.from({ length: 7 }, (_, i) => {
    const k = i / 6
    return [x - width / 2 + width * k, base - tall * (0.24 + Math.sin(Math.PI * (k * 0.86 + 0.1)) * (0.5 + rng() * 0.28))] as const
  })
  poly(p, [[x - width / 2 - 2, base], ...peaks, [x + width / 2 + 3, base]], hex('#e6f2fb'))
  peaks.forEach(([px, py], i) => {
    if (i === 0) return
    const [qx, qy] = peaks[i - 1]!
    const shade = py > qy
    const foot = qx + (px - qx) * 0.4
    if (shade) poly(p, [[qx, qy], [px, py], [px + 4, base], [foot, base]], i % 2 === 0 ? hex('#8fb9de') : hex('#a9cdea'))
    else poly(p, [[qx + 2, qy + 3], [px, py], [px - 2, py + tall * 0.34]], SNOW)
  })
  for (let y = base - 4; y < base; y++) for (let dx = -width / 2 - 2; dx < width / 2 + 3; dx++) if (dither(x + dx, y) < (y - base + 5) / 5) tint(p, x + dx, y, hex('#4f9fd0'), 0.7)
}

export const createPenguins: SceneFactory = (w, h) => {
  const horizon = Math.round(h * 0.47)
  const shore = Math.round(h * 0.61)
  const cx = Math.round(w / 2)

  const sky = createPixels(w, h)
  gradient(sky, 0, horizon, ['#5b97cf', '#86b9e2', '#b9d8ec', '#e9e2ea', '#ffd8cf', '#ffe9c8'], 20)
  const sunX = cx - Math.round(Math.min(w * 0.24, 104))
  const sunY = horizon - 22
  glow(sky, sunX, sunY, 130, 80, hex('#fffbe6'), 0.75)
  // Ice crystals in the air draw a halo with two mock suns
  const halo = Math.round(clamp(h * 0.25, 48, 64))
  for (let y = 0; y < horizon; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - sunX, y - sunY) - halo
      if (Math.abs(d) < 3.2) tint(sky, x, y, d < -0.8 ? hex('#ffd9b0') : SNOW, (1 - Math.abs(d) / 3.2) * 0.5)
    }
  }
  for (const side of [-1, 1]) glow(sky, sunX + side * halo, sunY, 9, 7, hex('#fff3cf'), 0.9)
  disc(sky, sunX, sunY, 8, hex('#fffdf2'))
  const clouds = createClouds(w, Math.round(horizon * 0.55), 38, 0.34, (_, density) => (density > 0.07 ? SNOW : hex('#e2edf6')))

  const land = createPixels(w, h)
  terrain(land, (x) => horizon - 8 - noise(x / 58, 0, 9) * 34 - noise(x / 13, 1, 9) * 8, horizon, (x, y, top) => {
    const lit = noise(x / 11 - y / 9, y / 13, 24) > 0.5
    return mix(lit ? hex('#f2f4fb') : hex('#a9c0e0'), hex('#ffe3da'), Math.floor(clamp((y - top) / 34) * 6 + dither(x, y)) / 9)
  })
  const bergs = createPixels(w, h)
  paintIceberg(bergs, cx - Math.round(Math.min(w * 0.4, 178)), horizon + 5, 78, 44, 5)
  paintIceberg(bergs, cx + Math.round(Math.min(w * 0.05, 20)), horizon + 3, 46, 24, 12)
  paintIceberg(bergs, cx + Math.round(Math.min(w * 0.42, 186)), horizon + 6, 92, 62, 8)

  // ── The ice we stand on ──
  const ice = createPixels(w, h)
  const lip = (x: number) => shore + Math.round(noise(x / 46, 0, 31) * 9 + noise(x / 9, 1, 31) * 2 - 4)
  const ramp = ['#fbfcff', '#eef4fb', '#d3e1f1', '#aec6e3', '#86a5cf', '#5f80b3', '#456398'].map(hex)
  terrain(ice, lip, h, (x, y, top) => {
    const d = y - top
    if (d < 2) return SNOW
    if (d < 6) return d < 4 ? BLUE : hex('#7fb2dc')
    const k = ((y - shore) / (h - shore)) ** 1.25 * 6.2
    // Ridges carved by the wind
    const ridge = (noise(x / 42 + y / 15, y / 5, 47) - 0.5) * 1.7
    return ramp[clamp(Math.floor(k + ridge + dither(x, y)), 0, 6)]!
  })

  const ground = shore + Math.round((h - shore) * 0.25)
  const stationX = cx + Math.round(Math.min(w * 0.16, 62))
  const station = createPixels(w, h)
  paintStation(station, stationX, ground)
  for (let x = stationX - 20; x < stationX + 160; x++) for (let y = ground - 1; y < ground + 5; y++) if (dither(x, y) < 0.5) tint(ice, x, y, hex('#6f93c6'), 0.5)

  const rng = createRng(70)
  const flakes = Array.from({ length: Math.round((w * h) / 1500) }, () => ({ x: rng(), y: rng(), speed: 5 + rng() * 8, phase: rng() * 6 }))

  // The colony: where they stand, how big and how curious
  const spread = Math.min(1, w / 400)
  const colony = [
    { dx: -168, dy: 8, scale: 0.72, look: 0 },
    { dx: -146, dy: 3, scale: 0.68, look: 0.4 },
    { dx: -124, dy: 13, scale: 0.78, look: 0 },
    { dx: -92, dy: 30, scale: 1.08, look: 0.2 },
    { dx: -44, dy: 36, scale: 1.14, look: 0 },
  ]
  const camera = cx + Math.round(Math.min(w * 0.1, 38))
  const row = (dy: number) => shore + Math.round(((h - shore) * (dy + 12)) / 90)

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, Math.round(horizon * 0.06), t * 1.1)
      if (weather > 0) for (let i = 0; i < horizon * w; i++) out.data[i] = mix(out.data[i]!, hex('#8fa6c6'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.24, SNOW, horizon)
      overlay(out, land)
      for (let y = horizon; y < horizon + 4; y++) rect(out, 0, y, w, 1, mix(hex('#8fc3e0'), hex('#5fa3cc'), (y - horizon) / 4))
      overlay(out, bergs)
      reflect(out, horizon + 4, t, hex('#1f6493'), { near: 0.3, far: 0.66, sway: 0.8 })
      for (let y = horizon + 2; y < shore + 6; y += 2) for (let x = 0; x < w; x++) if (noise(x / 13 + t * 0.1, y * 0.7, 53) > 0.73) tint(out, x, y, SNOW, 0.5)
      // Floes drift by; one of them has a passenger
      for (const [offset, half, dy] of [[0.1, 17, 13], [0.5, 11, 9], [0.82, 21, 16]] as const) {
        const fx = Math.round(((offset * (w + 80) + t * 1.6) % (w + 80)) - 40)
        const fy = horizon + Math.round(((shore - horizon) * dy) / 24)
        ellipse(out, fx, fy + 2, half, 2, hex('#6fb4da'))
        ellipse(out, fx, fy, half, 2, SNOW)
        if (half === 17) paintPenguin(out, fx + 2, fy, 0.44, 1, t, { look: 0.5 })
      }

      overlay(out, ice)
      // Wind turbine behind the station
      const mill = stationX + 156
      rect(out, mill, ground - 72, 2, 72, hex('#8f9cba'))
      for (let i = 0; i < 3; i++) {
        const a = t * 1.1 + (i * Math.PI * 2) / 3
        line(out, mill + 1, ground - 73, mill + 1 + Math.cos(a) * 17, ground - 73 + Math.sin(a) * 17, 2, hex('#f2f5fa'))
      }
      disc(out, mill + 1, ground - 73, 2, RED)
      overlay(out, station)
      // Flag
      const pole = stationX - 22
      rect(out, pole, ground - 54, 1, 55, hex('#5a6a92'))
      disc(out, pole, ground - 55, 1, GOLD)
      for (let k = 0; k < 23; k++) {
        const wave = Math.round(Math.sin(t * 2.4 - k * 0.42) * (0.4 + k * 0.07))
        rect(out, pole + 1 + k, ground - 53 + wave, 1, 13, k < 8 ? hex('#3f6fb0') : hex('#f6f8fc'))
        if (k >= 8) rect(out, pole + 1 + k, ground - 49 + wave, 1, 5, RED)
      }

      colony.forEach(({ dx, dy, scale, look }, i) => {
        const facing = Math.sin(t * 0.23 + i * 2.1) > -0.3 ? 1 : -1
        const flap = Math.max(0, Math.sin(t * 0.37 + i * 1.9) - 0.86) * 6 * (0.5 + Math.abs(Math.sin(t * 5)) * 0.5)
        const nod = look * (Math.sin(t * 0.5 + i) > 0 ? 1 : 0)
        paintPenguin(out, cx + Math.round(dx * spread), row(dy), scale, facing, t + i, { flap, look: nod })
      })
      // One walks across behind the group, in no hurry
      const walker = ((t * 5.5 + w * 0.46) % (w + 60)) - 30
      paintPenguin(out, Math.round(walker), row(15), 0.86, 1, t, { walk: t * 4.4 })
      paintChick(out, cx - Math.round(66 * spread), row(37), 1.12, 1, t, Math.max(0, Math.sin(t * 0.9)) * Math.abs(Math.sin(t * 6)))
      paintChick(out, cx - Math.round(112 * spread), row(34), 1, Math.sin(t * 0.3) > 0 ? 1 : -1, t + 2, 0)

      paintScientist(out, camera + 42, row(33), t)
      paintPenguin(out, camera - 14, row(34), 1.1, 1, t + 1.4, { look: Math.sin(t * 0.6) > 0 ? 1 : 0.3, flap: Math.max(0, Math.sin(t * 0.8)) * 0.3 })

      // Down the near slope on its belly
      const slide = ((t * 26 + w * 0.1) % (w * 1.9 + 120)) - 50
      const track = row(62)
      if (slide < w + 90) {
        for (let k = 8; k < 90; k++) tint(out, slide - k, track - 1 + (k % 3 === 0 ? 1 : 0), hex('#3f5f98'), 0.4 * (1 - k / 90))
        paintSlider(out, Math.round(slide), track, 1.15, t)
        for (let i = 0; i < 9; i++) {
          const age = (t * 1.3 + i / 9) % 1
          tint(out, slide - 8 - age * 26 - i, track - 2 - Math.sin(age * Math.PI) * (4 + (i % 4) * 2), SNOW, 0.9 * (1 - age))
        }
      }

      // Powder on the wind
      for (const { x, y, speed, phase } of flakes) {
        const fx = (x * w + t * speed * 1.5 + Math.sin(t * 0.6 + phase) * 8) % w
        tint(out, fx, (y * h + t * speed) % h, SNOW, 0.75)
      }
      paintRain(out, t, weather, hex('#f2f7ff'))
    },
  }
}
