/** Molinos: tulips in every color and the windmills turning over the canal. */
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
  sprite,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#22283f')
const GRASS = ['#a8c95c', '#7fb04f', '#548a48', '#376a48'].map(hex)
const CREAM = hex('#fbf0dc')

interface Bloom {
  light: Color
  main: Color
  dark: Color
}

const bloom = (light: string, main: string, dark: string): Bloom => ({ light: hex(light), main: hex(main), dark: hex(dark) })

const BLOOMS: readonly Bloom[] = [
  bloom('#ff8a6a', '#e5433f', '#a62a3f'),
  bloom('#fff0a0', '#ffcf3f', '#d9952e'),
  bloom('#ffc4d4', '#f2789f', '#b94a80'),
  bloom('#ffc07a', '#f88a3a', '#c25a30'),
  bloom('#c9a0e6', '#8f5bbd', '#5d3b8f'),
  bloom('#ffffff', '#f6e6e4', '#c9a9bb'),
]

const TULIP = ['.a..a..b.', '.aa.aa.b.', '.aaaabbb.', '.aaabbbb.', '.aaabbbc.', '.aabbbcc.', '..abbcc..', '...bcc...']

interface Mill {
  x: number
  base: number
  scale: number
  speed: number
  phase: number
  body: readonly [light: string, main: string, dark: string]
}

/** The mill without its sails. `scale` 1 is about 78 pixels tall. */
const paintMill = (p: Pixels, { x, base, scale, body }: Mill) => {
  const s = (v: number) => v * scale
  const [light, main, dark] = body.map(hex) as [Color, Color, Color]
  // Brick base, thatched body, wooden gallery
  poly(p, [[x - s(17), base], [x - s(15), base - s(25)], [x + s(15), base - s(25)], [x + s(17), base]], hex('#b5624c'))
  poly(p, [[x + s(6), base], [x + s(5), base - s(25)], [x + s(15), base - s(25)], [x + s(17), base]], hex('#8a4544'))
  if (scale > 0.6) for (let y = 3; y < s(25); y += 3) rect(p, x - s(16), base - y, s(32), 1, mix(hex('#8a4544'), hex('#b5624c'), 0.4))
  poly(p, [[x - s(15), base - s(26)], [x - s(9), base - s(66)], [x + s(9), base - s(66)], [x + s(15), base - s(26)]], main)
  poly(p, [[x - s(15), base - s(26)], [x - s(9), base - s(66)], [x - s(5), base - s(66)], [x - s(9), base - s(26)]], light)
  poly(p, [[x + s(6), base - s(26)], [x + s(4), base - s(66)], [x + s(9), base - s(66)], [x + s(15), base - s(26)]], dark)
  if (scale > 0.6) {
    for (let y = s(30); y < s(64); y += 4) for (let dx = -s(13); dx < s(13); dx += 3) if (dither(x + dx, y) > 0.45 && p.data[Math.round(base - y) * p.w + Math.round(x + dx)] === main) rect(p, x + dx, base - y, 1, 2, dark)
  }
  // Cap
  poly(p, [[x - s(11), base - s(65)], [x - s(9), base - s(73)], [x - s(3), base - s(79)], [x + s(6), base - s(78)], [x + s(13), base - s(65)]], hex('#3f5266'))
  poly(p, [[x - s(11), base - s(65)], [x - s(9), base - s(73)], [x - s(3), base - s(79)], [x - s(1), base - s(79)], [x - s(6), base - s(65)]], hex('#64809a'))
  rect(p, x - s(11), base - s(66), s(24), Math.max(1, s(2)), CREAM)
  // Windows and door
  const win = Math.max(2, Math.round(s(5)))
  for (const [dx, dy] of [[-3, 56], [3, 44], [-5, 34]] as const) {
    rect(p, x + s(dx) - 1, base - s(dy) - 1, win + 2, win + 3, CREAM)
    rect(p, x + s(dx), base - s(dy), win, win + 1, hex('#33405a'))
  }
  rect(p, x - s(5), base - s(15), s(9), s(15), CREAM)
  rect(p, x - s(4), base - s(14), s(7), s(14), hex('#2f7a5f'))
  rect(p, x - s(22), base - s(28), s(44), Math.max(1, s(2)), hex('#8a5a44'))
  for (let dx = -22; dx <= 22; dx += 5) rect(p, x + s(dx), base - s(33), 1, s(5), CREAM)
  rect(p, x - s(22), base - s(34), s(44) + 1, 1, CREAM)
  for (const side of [-1, 1]) line(p, x + s(21) * side, base - s(26), x + s(15) * side, base - s(18), 1, hex('#8a5a44'))
}

/** Four lattice sails. */
const paintSails = (out: Pixels, { x, base, scale, speed, phase }: Mill, t: number) => {
  const hubY = base - 69 * scale
  const reach = 47 * scale
  const wood = hex('#7a4a3e')
  for (let i = 0; i < 4; i++) {
    const a = t * speed + phase + (i * Math.PI) / 2
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    const at = (along: number, side: number) => [x + ux * along - uy * side, hubY + uy * along + ux * side] as const
    const wide = 9 * scale
    poly(out, [at(reach * 0.2, 0), at(reach, 0), at(reach, wide), at(reach * 0.2, wide)], hex('#f6e7cb'))
    for (let k = 0.2; k <= 1.01; k += 0.16) {
      const [x0, y0] = at(reach * k, 0)
      const [x1, y1] = at(reach * k, wide)
      line(out, x0, y0, x1, y1, 1, hex('#c49a78'))
    }
    const [mx0, my0] = at(reach * 0.2, wide * 0.55)
    const [mx1, my1] = at(reach, wide * 0.55)
    line(out, mx0, my0, mx1, my1, 1, hex('#dcc0a0'))
    const [ex, ey] = at(reach, 0)
    line(out, x, hubY, ex, ey, scale > 0.6 ? 2 : 1, wood)
  }
  disc(out, x, hubY, Math.max(1, Math.round(3 * scale)), INK)
  disc(out, x, hubY, Math.max(0, Math.round(1.4 * scale)), hex('#e5433f'))
}

/** On the way home with a basket full of flowers. `y` is the path. */
const paintCyclist = (out: Pixels, x: number, y: number, t: number) => {
  const turn = t * 3.4
  const skin = hex('#f0b894')
  const navy = hex('#2f4a7c')
  const frame = hex('#1f5f66')
  for (let dx = -18; dx < 20; dx++) tint(out, x + dx, y + 1, INK, 0.3)
  for (const wx of [-12, 13]) {
    for (let a = 0; a < 60; a++) rect(out, x + wx + Math.cos(a * 0.1047) * 7.4, y - 7 + Math.sin(a * 0.1047) * 7.4, 1, 1, INK)
    for (let k = 0; k < 3; k++) {
      const a = turn * 1.3 + (k * Math.PI) / 3
      line(out, x + wx - Math.cos(a) * 6, y - 7 - Math.sin(a) * 6, x + wx + Math.cos(a) * 6, y - 7 + Math.sin(a) * 6, 1, hex('#c9cfd6'))
    }
  }
  const pedal = (k: number) => [x + Math.cos(turn + k) * 4, y - 7 + Math.sin(turn + k) * 4] as const
  const leg = (k: number, color: Color) => {
    const [fx, fy] = pedal(k)
    const kx = (x - 4 + fx) / 2 + 5
    const ky = (y - 25 + fy) / 2 - 1
    line(out, x - 4, y - 25, kx, ky, 4, color)
    line(out, kx, ky, fx, fy - 1, 3, color)
    rect(out, fx - 1, fy - 1, 5, 2, INK)
  }
  leg(Math.PI, mix(navy, INK, 0.4))
  // Frame
  line(out, x - 12, y - 7, x, y - 7, 1, frame)
  line(out, x, y - 7, x - 5, y - 22, 1, frame)
  line(out, x - 4, y - 18, x + 9, y - 20, 1, frame)
  line(out, x, y - 7, x + 9, y - 19, 1, frame)
  line(out, x - 12, y - 7, x - 4, y - 18, 1, frame)
  line(out, x + 13, y - 7, x + 9, y - 25, 1, frame)
  rect(out, x - 8, y - 24, 7, 2, INK)
  line(out, x + 9, y - 25, x + 5, y - 27, 1, INK)
  leg(0, navy)
  // Basket of tulips
  for (const [dx, i] of [[11, 0], [14, 1], [17, 2], [13, 4], [16, 3]] as const) {
    rect(out, x + dx, y - 30 - (i % 2) * 2, 1, 6, GRASS[2]!)
    rect(out, x + dx - 1, y - 33 - (i % 2) * 2, 3, 3, BLOOMS[i]!.main)
    rect(out, x + dx - 1, y - 33 - (i % 2) * 2, 1, 3, BLOOMS[i]!.light)
  }
  rect(out, x + 10, y - 25, 9, 6, hex('#b98250'))
  for (let dx = 1; dx < 9; dx += 2) rect(out, x + 10 + dx, y - 25, 1, 6, hex('#8d5c40'))
  // Coat, scarf in the wind, hair
  const coat = hex('#e0a63f')
  poly(out, [[x - 8, y - 22], [x - 7, y - 33], [x - 2, y - 38], [x + 3, y - 37], [x + 3, y - 30], [x, y - 22]], coat)
  poly(out, [[x - 8, y - 22], [x - 7, y - 33], [x - 4, y - 36], [x - 5, y - 22]], mix(coat, INK, 0.25))
  line(out, x, y - 34, x + 4, y - 29, 3, mix(coat, CREAM, 0.15))
  line(out, x + 4, y - 29, x + 7, y - 27, 2, mix(coat, CREAM, 0.15))
  const flap = Math.sin(t * 3)
  line(out, x - 2, y - 38, x - 10, y - 38 + flap * 1.5, 2, hex('#c23b45'))
  line(out, x - 10, y - 38 + flap * 1.5, x - 16, y - 36 - flap * 1.5, 2, hex('#c23b45'))
  rect(out, x - 3, y - 39, 7, 2, hex('#c23b45'))
  ellipse(out, x, y - 44, 5, 5, hex('#a5532f'))
  ellipse(out, x + 2, y - 43, 3, 4, skin)
  rect(out, x + 5, y - 43, 2, 1, skin)
  rect(out, x + 3, y - 44, 1, 2, INK)
  rect(out, x + 3, y - 40, 2, 1, hex('#b84f4a'))
  tint(out, x + 2, y - 41, hex('#e06a5a'), 0.6)
  rect(out, x - 4, y - 49, 9, 2, hex('#a5532f'))
  ellipse(out, x - 6, y - 45, 2, 2, hex('#a5532f'))
}

export const createTulips: SceneFactory = (w, h) => {
  const canal = Math.round(h * 0.56)
  const field = canal + 22
  const cx = Math.round(w / 2)

  const sky = createPixels(w, h)
  gradient(sky, 0, canal, ['#3f8fd0', '#6cb2e0', '#a2d6ea', '#d8f0ec', '#fff3d6'], 18)
  const clouds = createClouds(w, Math.round(canal * 0.62), 17, 0.45, (_, density) => (density > 0.1 ? hex('#ffffff') : density > 0.04 ? hex('#eef6f6') : hex('#cfe5f0')))

  // ── The other bank ──
  const bank = createPixels(w, h)
  const rng = createRng(6)
  for (let x = -6; x < w + 6; x += 5 + rng() * 8) {
    const r = 3 + rng() * 5
    ellipse(bank, x, canal - 5 - r * 0.6, r * 1.1, r, hex(rng() < 0.5 ? '#8fb9a0' : '#7aa894'))
  }
  // A village and its church
  const church = cx - Math.round(Math.min(w * 0.07, 30))
  for (const [dx, bw, tall, roof] of [[-34, 15, 10, '#c9654c'], [-18, 12, 8, '#a8524a'], [12, 16, 9, '#d27a52'], [30, 12, 11, '#b0584a']] as const) {
    rect(bank, church + dx, canal - 3 - tall, bw, tall, hex('#f0dcc4'))
    poly(bank, [[church + dx - 1, canal - 3 - tall], [church + dx + bw / 2, canal - 11 - tall], [church + dx + bw + 1, canal - 3 - tall]], hex(roof))
    for (let i = 3; i < bw - 2; i += 4) rect(bank, church + dx + i, canal - tall, 2, 3, hex('#5f7f96'))
  }
  rect(bank, church - 4, canal - 32, 9, 30, hex('#d9a98a'))
  rect(bank, church - 4, canal - 32, 3, 30, hex('#f0cfae'))
  rect(bank, church - 1, canal - 27, 3, 4, CREAM)
  poly(bank, [[church - 5, canal - 32], [church + 6, canal - 32], [church + 1, canal - 50], [church, canal - 50]], hex('#56748a'))
  rect(bank, 0, canal - 4, w, 4, GRASS[1]!)
  for (let x = 0; x < w; x++) {
    if (dither(x, 3) > 0.5) rect(bank, x, canal - 5, 1, 1, GRASS[0]!)
    rect(bank, x, canal - 1, 1, 1, GRASS[3]!)
  }

  const big = clamp(h / 240, 1, 1.35)
  const mills: readonly Mill[] = [
    { x: cx - Math.round(Math.min(w * 0.45, 214)), base: canal - 3, scale: 0.4, speed: 0.27, phase: 1, body: ['#a98a6a', '#8a6a58', '#6a5052'] },
    { x: cx - Math.round(Math.min(w * 0.3, 128)), base: canal - 2, scale: 0.78 * big, speed: 0.22, phase: 0.5, body: ['#7fa08a', '#54796c', '#3a5a5a'] },
    { x: cx + Math.round(Math.min(w * 0.47, 232)), base: canal - 2, scale: 0.6, speed: 0.25, phase: 0.2, body: ['#c9a078', '#a57c60', '#7a5852'] },
    { x: cx + Math.round(Math.min(w * 0.24, 104)), base: canal - 2, scale: 1.12 * big, speed: 0.19, phase: 0.9, body: ['#b98a62', '#8f644e', '#63464a'] },
  ]
  for (const mill of mills) paintMill(bank, mill)

  // ── This bank ──
  const near = createPixels(w, h)
  const vx = cx - Math.round(Math.min(w * 0.06, 24))
  const horizon = canal - 12
  for (let y = field; y < h; y++) {
    const depth = 40 / (y - horizon)
    const k = (y - field) / (h - field)
    for (let x = 0; x < w; x++) {
      if (y < field + 5) {
        near.data[y * w + x] = y === field ? GRASS[0]! : dither(x, y) > 0.6 ? GRASS[1]! : GRASS[2]!
        continue
      }
      if (y < field + 11) {
        near.data[y * w + x] = y === field + 5 || noise(x / 5, y, 8) > 0.74 ? hex('#c9a884') : hex('#e6cda6')
        continue
      }
      const u = ((x - vx) * depth) / 30 + 200
      const row = Math.floor(u)
      const across = u - row
      const { light, main, dark } = BLOOMS[row % BLOOMS.length]!
      let color: Color
      if (across > 0.8) color = across > 0.86 && across < 0.95 ? hex('#6b5a48') : GRASS[3]!
      else {
        // Each row is a hedge of flowers: lit on top, green on its side
        const n = noise(u * 9, 30 * depth * 3.2, 3) * 0.7 + dither(x, y) * 0.3
        const lit = across < 0.16 ? n + 0.16 : across > 0.62 ? n - 0.26 : n
        color = lit > 0.62 ? light : lit > 0.34 ? main : lit > 0.18 ? dark : GRASS[2]!
      }
      near.data[y * w + x] = mix(color, hex('#2a3f5c'), Math.floor(clamp(k * 1.15 - 0.2) * 9 + dither(x, y)) / 15)
    }
  }
  // Grass on the edge of the water
  for (let x = 0; x < w; x += 2) if (noise(x / 6, 0, 12) > 0.45) rect(near, x, field - 1 - Math.floor(noise(x, 1, 4) * 3), 1, 4, GRASS[(x >> 1) % 2]!)

  // ── Flowers right in front of us ──
  const front = Array.from({ length: Math.ceil(w / 9) }, (_, i) => ({
    x: i * 9 + rng() * 6 - 2,
    y: h - 26 - rng() * 12 + (i % 2) * 11,
    bloom: BLOOMS[Math.floor(noise(i / 5, 0, 14) * 5.99)]!,
    phase: rng() * 2,
  })).sort((a, b) => a.y - b.y)

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      scroll(out, clouds, Math.round(canal * 0.08), t * 1.5)
      if (weather > 0) for (let i = 0; i < canal * w; i++) out.data[i] = mix(out.data[i]!, hex('#8da3b5'), 0.5 * weather)
      paintFlash(out, lightning(t, storm) * 0.26, hex('#ffffff'), canal)
      // Storks going somewhere
      for (let i = 0; i < 5; i++) {
        const bx = w + 50 - ((t * 6 + 40) % (w + 110)) + Math.abs(i - 2) * 9
        const by = canal * 0.3 + (i - 2) * 6 + Math.sin(t * 0.5) * 3
        const flap = Math.sin(t * 2.6 + i) * 2
        line(out, bx - 1, by, bx + 3, by - flap, 1, hex('#5f7f9c'))
        line(out, bx - 1, by, bx - 4, by - flap, 1, hex('#5f7f9c'))
        rect(out, bx - 3, by, 4, 1, hex('#5f7f9c'))
      }
      overlay(out, bank)
      for (const mill of mills) paintSails(out, mill, t)
      reflect(out, canal, t, hex('#2f6f8f'), { near: 0.3, far: 0.5, sway: 0.7 })
      for (let y = canal + 2; y < field; y += 3) for (let x = 0; x < w; x++) if (noise(x / 14 + t * 0.12, y, 21) > 0.72) tint(out, x, y, hex('#e6f8f6'), 0.5)
      // Two ducks
      for (const [dx, lag] of [[0, 0], [13, 0.8]] as const) {
        const duck = Math.round(((t * 2 + w * 0.5) % (w + 60)) - 30 - dx)
        const dy = canal + 11 + Math.round(Math.sin(t * 0.8 + lag) * 0.5)
        rect(out, duck - 4, dy, 8, 3, hex('#8a6a54'))
        rect(out, duck - 5, dy - 1, 3, 1, hex('#8a6a54'))
        rect(out, duck + 3, dy - 4, 3, 4, hex('#2f7a5f'))
        rect(out, duck + 6, dy - 3, 2, 1, hex('#ffb347'))
        for (let i = 0; i < 12; i++) tint(out, duck - 5 - i, dy + 2 + Math.round(i * 0.14), hex('#ffffff'), 0.4 * (1 - i / 12))
      }
      overlay(out, near)
      paintCyclist(out, Math.round(((t * 13 + w * 0.22) % (w + 90)) - 45), field + 8, t)

      for (const { x, y, bloom: { light, main, dark }, phase } of front) {
        // The breeze crosses the field in waves
        const sway = Math.sin(t * 1.1 - x * 0.02 + phase) * 1.6
        const fx = Math.round(x + sway)
        line(out, x + 4, h + 6, fx + 4, y + 7, 2, GRASS[3]!)
        poly(out, [[x + 3, h + 4], [x - 3 + sway * 0.5, y + 14], [x + 2, y + 24]], GRASS[2]!)
        poly(out, [[x + 5, h + 4], [x + 12 + sway * 0.5, y + 12], [x + 8, y + 24]], GRASS[3]!)
        const shade = hex('#3a2f5a')
        sprite(out, fx, y, TULIP, { a: mix(light, shade, 0.1), b: mix(main, shade, 0.14), c: mix(dark, shade, 0.2) })
      }
      if (weather === 0) glow(out, w * 0.16, 0, w * 0.5, canal * 0.9, hex('#e6f7ff'), 0.34)
      paintRain(out, t, weather, hex('#eaf4ff'))
    },
  }
}
