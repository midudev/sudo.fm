/** Sabana: giraffes and elephants on their way to the waterhole as the sun goes down. */
import {
  clamp,
  createClouds,
  createPixels,
  createRng,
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
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { scaledPen } from './scaledPen.ts'
import { ellipse, line, type Point } from './shapes.ts'

const INK = hex('#2a1222')
const TREE = hex('#3d1a2b')
const RIM = hex('#ffb45e')

/** A leg that walks: `phase` goes once around per two steps. */
const gait = (phase: number, stride: number) => ({ reach: Math.sin(phase) * stride, lift: Math.max(0, Math.cos(phase)) * 3.4 })

const GIRAFFE = {
  coat: hex('#f0b35c'),
  light: hex('#ffd791'),
  patch: hex('#a5532f'),
  shade: hex('#b9753f'),
  far: hex('#8f5436'),
  mane: hex('#7a3a2a'),
  nose: hex('#fbe3b8'),
}

/** How much closer this point is to its patch than to the next one. */
const patchEdge = (u: number, v: number): number => {
  const cu = Math.floor(u)
  const cv = Math.floor(v)
  let first = 9
  let second = 9
  for (let j = cv - 1; j <= cv + 1; j++) {
    for (let i = cu - 1; i <= cu + 1; i++) {
      const d = Math.hypot(u - i - 0.15 - noise(i * 7.3, j * 5.1, 6) * 0.7, v - j - 0.15 - noise(i * 3.7, j * 9.1, 7) * 0.7)
      if (d < first) [first, second] = [d, first]
      else if (d < second) second = d
    }
  }
  return second - first
}

/** About 122 units tall. `walked` is how far it has gone, so its hooves stay where they land. */
const paintGiraffe = (layer: Pixels, x: number, y: number, scale: number, facing: 1 | -1, walked: number, t: number) => {
  const p = scaledPen(layer, x, y, scale, facing)
  const phase = (walked / (scale * 11)) * Math.PI * 0.5
  const leg = (hx: number, offset: number, color: Color, hoof: Color) => {
    const { reach, lift } = gait(phase + offset, 8)
    const kx = hx + reach * 0.5 + lift * 0.9
    p.line(hx, -52, kx, -27 - lift * 0.4, 5.4, color)
    p.line(kx, -27 - lift * 0.4, hx + reach, -3 - lift, 3.6, color)
    p.ellipse(kx, -27 - lift * 0.4, 2.6, 2.6, color)
    p.dot(hx + reach - 2.4, -4 - lift, 6, 4, hoof)
  }
  leg(-13, Math.PI, GIRAFFE.far, INK)
  leg(13, 0, GIRAFFE.far, INK)

  // Tail
  const flick = Math.sin(t * 1.7) * 3
  p.line(-20, -66, -23 - flick * 0.3, -46, 1.6, GIRAFFE.shade)
  p.line(-23 - flick * 0.3, -46, -24 - flick, -37, 3, GIRAFFE.mane)

  // Body, and a neck that sways with every step
  const sway = Math.sin(phase * 2) * 1.6
  const top: Point = [34 + sway, -116]
  p.poly([[-21, -62], [-17, -70], [2, -74], [14, -82], [22, -70], [20, -52], [6, -47], [-10, -48], [-19, -52]], GIRAFFE.coat)
  p.poly([[6, -74], [22, -64], [top[0] + 2, top[1] + 8], [top[0] - 7, top[1] + 1]], GIRAFFE.coat)
  leg(-16, 0, GIRAFFE.coat, INK)
  leg(16, Math.PI, GIRAFFE.coat, INK)

  // Patches: cells of the coat with light lines in between
  const cell = Math.max(3.6, 7.6 * scale)
  const reach = Math.ceil(46 * scale)
  for (let dy = -Math.ceil(114 * scale); dy < -30 * scale; dy++) {
    for (let dx = -reach; dx < reach; dx++) {
      const px = Math.round(x) + dx
      const at = (Math.round(y) + dy) * layer.w + px
      if (px < 0 || px >= layer.w || layer.data[at] !== GIRAFFE.coat) continue
      if (patchEdge((dx * facing) / cell, dy / cell) * cell > 1.15) layer.data[at] = GIRAFFE.patch
    }
  }
  p.line(-16, -71, 2, -75, 1.4, GIRAFFE.light)
  p.line(7, -76, top[0] - 7, top[1] + 2, 2.4, GIRAFFE.mane)

  // Head: long soft muzzle, big eye with lashes, ears and ossicones
  const [hx, hy] = top
  const ear = Math.sin(t * 0.9 + x) > 0.9 ? 2 : 0
  for (const dx of [-5, 1]) {
    p.line(hx + dx, hy - 4, hx + dx - 1, hy - 11, 1.8, GIRAFFE.shade)
    p.dot(hx + dx - 2.4, hy - 13.4, 3.4, 3, INK)
  }
  p.poly([[hx - 6, hy - 1], [hx - 16, hy - 5 + ear], [hx - 15, hy + ear], [hx - 7, hy + 3]], GIRAFFE.coat)
  p.line(hx - 7, hy + 1, hx - 13, hy - 2 + ear, 1.2, hex('#f2a08a'))
  p.ellipse(hx, hy + 1, 7.4, 6.6, GIRAFFE.coat)
  p.poly([[hx, hy - 5], [hx + 8, hy - 2], [hx + 18, hy + 5], [hx + 18, hy + 10], [hx + 12, hy + 12], [hx, hy + 8]], GIRAFFE.coat)
  p.ellipse(hx + 15, hy + 7.4, 5, 4.2, GIRAFFE.nose)
  p.dot(hx - 3, hy + 2, 3, 3, GIRAFFE.patch)
  p.dot(hx + 17, hy + 5, 1.6, 1.6, GIRAFFE.mane)
  const chew = Math.sin(t * 2.6) > 0 ? 0 : 1
  p.line(hx + 11, hy + 10 + chew * 0.6, hx + 17, hy + 9.4, 1, GIRAFFE.mane)
  const blink = (t + x * 0.3) % 6.1 < 0.18
  if (blink) p.dot(hx + 2, hy + 1, 4, 1, INK)
  else {
    p.dot(hx + 2, hy - 1, 3.4, 3.8, INK)
    p.dot(hx + 4, hy - 1, 1.2, 1.2, hex('#ffffff'))
  }
  // Long lashes, swept back
  p.line(hx - 1, hy - 2, hx + 3, hy - 2.2, 1, INK)
}

const ELEPHANT = {
  skin: hex('#8a6a7c'),
  light: hex('#b98d92'),
  rim: hex('#f2b48a'),
  dark: hex('#5f465e'),
  far: hex('#4c364e'),
  pink: hex('#c98a8c'),
  ivory: hex('#fff0d2'),
}

/** About 66 units tall. Small ones have bigger heads. */
const paintElephant = (layer: Pixels, x: number, y: number, scale: number, facing: 1 | -1, walked: number, t: number, calf = false) => {
  const p = scaledPen(layer, x, y, scale, facing)
  const phase = (walked / (scale * 8)) * Math.PI * 0.5
  const leg = (hx: number, offset: number, color: Color) => {
    const { reach, lift } = gait(phase + offset, 5)
    p.poly([[hx - 7, -34], [hx + 7, -34], [hx + 6 + reach, -2 - lift * 0.5], [hx - 5 + reach, -2 - lift * 0.5]], color)
    p.dot(hx - 5.5 + reach, -3 - lift * 0.5, 12, 3, color)
    for (const dx of [-4, -0.5, 3]) p.dot(hx + reach + dx, -2 - lift * 0.5, 2, 2, hex('#e9c9b4'))
  }
  leg(-17, Math.PI, ELEPHANT.far)
  leg(14, 0, ELEPHANT.far)
  const flick = Math.sin(t * 1.3) * 2
  p.line(-30, -46, -34 - flick * 0.4, -28, 1.6, ELEPHANT.dark)
  p.line(-34 - flick * 0.4, -28, -35 - flick, -23, 2.4, INK)
  p.ellipse(-5, -42, 26, 18, ELEPHANT.skin)
  p.ellipse(-5, -38, 24, 15, ELEPHANT.skin)
  for (let u = -26; u < 16; u += 0.5) p.dot(u, -42 - 17.6 * Math.sqrt(Math.max(0, 1 - ((u + 5) / 26) ** 2)), 1, 1.2, ELEPHANT.rim)
  p.ellipse(-5, -28, 19, 3, mix(ELEPHANT.skin, ELEPHANT.dark, 0.6))
  leg(-21, 0, ELEPHANT.skin)
  leg(10, Math.PI, ELEPHANT.skin)

  // Head, trunk and tusks
  const big = calf ? 1.22 : 1
  const hx = 24
  const hy = -50 + (calf ? 4 : 0) + Math.sin(phase * 2) * 0.7
  const swing = Math.sin(t * 0.8 + x * 0.01)
  const trunk: Point[] = Array.from({ length: 12 }, (_, i) => {
    const k = i / 11
    return [hx + 11 * big + Math.sin(k * 2.6) * 7 + k ** 2 * (3 + swing * 6), hy + 2 + k * (calf ? 34 : 41)]
  })
  trunk.forEach(([tx, ty], i) => p.ellipse(tx, ty, 5.4 * big * (1 - i * 0.052), 3.6, ELEPHANT.skin))
  trunk.forEach(([tx, ty], i) => {
    if (i > 1 && i % 2 === 0) p.line(tx - 2, ty, tx + 3 * (1 - i * 0.05), ty, 1, ELEPHANT.dark)
  })
  p.ellipse(hx + 2, hy, 14 * big, 14 * big, ELEPHANT.skin)
  p.ellipse(hx + 7, hy - 5 * big, 8 * big, 8 * big, ELEPHANT.skin)
  for (let u = -8; u < 13; u += 0.5) p.dot(hx + 3 + u, hy - 13.4 * big * Math.sqrt(Math.max(0, 1 - (u / (14 * big)) ** 2)), 1, 1.2, ELEPHANT.rim)
  if (!calf) {
    p.line(hx + 12, hy + 10, hx + 20, hy + 17, 3.2, ELEPHANT.ivory)
    p.line(hx + 20, hy + 17, hx + 26, hy + 16, 2.2, ELEPHANT.ivory)
  }
  // Smile, eye and cheek
  p.line(hx + 6, hy + 10 * big, hx + 11, hy + 12 * big, 1, ELEPHANT.far)
  const blink = (t + x) % 5.3 < 0.18
  p.dot(hx + 8, hy - 2, calf ? 4 : 3.4, blink ? 1 : calf ? 4.6 : 3.8, INK)
  if (!blink) p.dot(hx + 9.6, hy - 2, 1.6, 1.6, hex('#ffffff'))
  p.line(hx + 6, hy - 1, hx + 7, hy - 3, 1, ELEPHANT.dark)
  p.ellipse(hx + 9, hy + 5, 2.6, 1.6, ELEPHANT.pink)
  // The ear fans back and forth
  const fan = Math.sin(t * 1.1 + x) * 2.4
  p.poly([[hx - 1, hy - 11 * big], [hx - 14 - fan, hy - 15 * big], [hx - 22 - fan, hy - 4], [hx - 18 - fan, hy + 9 * big], [hx - 9 - fan * 0.5, hy + 17 * big], [hx - 1, hy + 8 * big]], ELEPHANT.dark)
  p.poly([[hx - 1, hy - 10 * big], [hx - 13 - fan, hy - 13 * big], [hx - 20 - fan, hy - 4], [hx - 16 - fan, hy + 8 * big], [hx - 9 - fan * 0.5, hy + 14 * big], [hx - 2, hy + 6 * big]], ELEPHANT.light)
  p.poly([[hx - 4, hy - 6 * big], [hx - 12 - fan, hy - 9 * big], [hx - 16 - fan, hy - 3], [hx - 13 - fan, hy + 5 * big], [hx - 8 - fan * 0.5, hy + 9 * big]], ELEPHANT.pink)
}

/** Flat crowns on thin forked trunks. */
const paintAcacia = (p: Pixels, x: number, y: number, size: number, color: Color, light: Color, seed: number) => {
  const rng = createRng(seed)
  const fork = y - size * 0.36
  line(p, x, y + 2, x - size * 0.03, fork, Math.max(2, size * 0.07), color)
  const crowns: [number, number, number][] = []
  for (let i = 0; i < 5; i++) {
    const side = (i - 2) / 2
    const ex = x + side * size * 0.48 + (rng() - 0.5) * size * 0.08
    const ey = y - size * (0.84 - Math.abs(side) * 0.16) + (rng() - 0.5) * size * 0.05
    line(p, x - size * 0.03, fork, x + side * size * 0.2, fork - size * 0.22, Math.max(1, size * 0.035), color)
    line(p, x + side * size * 0.2, fork - size * 0.22, ex, ey, Math.max(1, size * 0.022), color)
    crowns.push([ex, ey, size * (0.27 - Math.abs(side) * 0.06)])
  }
  for (const [ex, ey, r] of crowns) {
    for (let i = 0; i < 7; i++) ellipse(p, ex + (rng() - 0.5) * r * 1.7, ey + (rng() - 0.5) * r * 0.22, r * (0.34 + rng() * 0.32), r * 0.17, color)
    for (let i = 0; i < r * 2; i++) {
      const lx = Math.round(ex - r + rng() * r * 2)
      const ly = Math.round(ey - r * 0.2 + rng() * r * 0.16)
      if (lx >= 0 && lx < p.w && p.data[ly * p.w + lx] === color) rect(p, lx, ly, 2, 1, light)
    }
  }
}

export const createSavanna: SceneFactory = (w, h) => {
  const plain = Math.round(h * 0.66)
  const shore = Math.round(h * 0.75)
  const cx = Math.round(w / 2)
  const sunR = Math.round(clamp(Math.min(w, h) * 0.21, 42, 62))
  const sunX = cx + Math.round(Math.min(w * 0.06, 26))
  const sunY = plain - Math.round(sunR * 0.56)

  const sky = createPixels(w, h)
  gradient(sky, 0, plain, ['#5a1f4e', '#962f4f', '#d2493f', '#f27a36', '#ffab45', '#ffd97a'], 22)
  glow(sky, sunX, sunY, sunR * 3.1, sunR * 2.4, hex('#ffe08a'), 0.6)
  const clouds = createClouds(w, Math.round(plain * 0.6), 93, 0.33, (y, density) => mix(hex('#a83a50'), hex('#ff9a55'), clamp(y / (plain * 0.6) + density * 2)))

  const land = createPixels(w, h)
  // The mountain, far beyond the haze
  const peak = cx - Math.round(Math.min(w * 0.3, 128))
  terrain(land, (x) => {
    const d = Math.abs(x - peak)
    return plain - Math.min(59, 62 * clamp(1.16 - d / 104) ** 1.25) - noise(x / 7, 0, 3) * 2.4
  }, plain, (x, y, top) => {
    const snow = plain - 47 + noise(x / 5, 2, 8) * 9
    const base = y < snow ? (x < peak ? hex('#ffc9a0') : hex('#e9938a')) : x < peak ? hex('#d9644a') : hex('#c2523f')
    return mix(base, hex('#ffb357'), Math.floor(clamp((y - top) / 52) * 7 + dither(x, y)) / 8)
  })
  terrain(land, (x) => plain - 5 - noise(x / 52, 0, 14) * 9, plain + 1, hex('#c9583a'))
  for (let i = 0; i < w / 26; i++) {
    const x = i * 26 + noise(i * 3.3, 0, 5) * 20
    paintAcacia(land, x, plain - 1, 11 + noise(i * 1.7, 4, 5) * 9, hex('#9c3b35'), hex('#c2523a'), 300 + i)
  }
  // Dry grass, darker as it gets closer
  const grass = ['#e58a3c', '#c76a34', '#9c4a33', '#6e302f'].map(hex)
  for (let y = plain; y < shore; y++) {
    for (let x = 0; x < w; x++) {
      const k = ((y - plain) / (shore - plain)) * 3.4 + (noise(x / 24, y / 3, 11) - 0.5) * 1.2
      land.data[y * w + x] = grass[clamp(Math.floor(k + dither(x, y)), 0, 3)]!
    }
  }
  const rng = createRng(19)
  for (let i = 0; i < w * 0.9; i++) {
    const x = rng() * w
    const y = plain + 3 + rng() * (shore - plain - 4)
    rect(land, x, y - 2, 1, 3, rng() < 0.4 ? hex('#f6ab55') : grass[3]!)
  }

  // Big acacias frame the picture
  const trees = createPixels(w, h)
  const size = clamp(h * 0.52, 96, 172)
  const left = cx - Math.round(Math.min(w * 0.43, 196))
  paintAcacia(trees, left, shore - 5, size, TREE, hex('#8a3a34'), 8)
  paintAcacia(trees, cx + Math.round(Math.min(w * 0.5, 224)), shore - 10, size * 0.62, hex('#51212f'), hex('#a5483a'), 27)

  // ── The near shore ──
  const bank = createPixels(w, h)
  const lip = (x: number) => {
    const side = Math.abs(x - cx) / (w / 2)
    return h - 3 - clamp((side - 0.46) / 0.54) ** 1.5 * Math.min(40, (h - shore) * 0.62) - noise(x / 17, 0, 41) * 4
  }
  terrain(bank, lip, h, (x, y, top) => (y - top < 2 ? hex('#6e302f') : dither(x, y) > 0.6 ? hex('#3a1828') : INK))
  const blades = Array.from({ length: Math.round(w / 2.6) }, () => {
    const x = rng() * w
    return { x, y: lip(x) + 3, tall: (7 + rng() * 15) * (0.5 + Math.abs(x - cx) / w), lean: (rng() - 0.5) * 8, phase: rng() * 2, color: rng() < 0.3 ? hex('#8a3d33') : rng() < 0.5 ? hex('#53222f') : INK }
  })

  const animals = createPixels(w, h)
  // Everybody walks to the right at a speed that suits their size
  const at = (t: number, speed: number, offset: number) => ((t * speed + offset) % (w + 190)) - 95

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      // The sun wobbles near the ground, where the air is hot
      for (let dy = -sunR; dy <= sunR; dy++) {
        const y = sunY + dy
        if (y < 0 || y >= plain) continue
        const low = clamp((dy + sunR * 0.3) / sunR)
        const half = Math.sqrt((sunR + 0.35) ** 2 - dy * dy) + Math.sin(y * 0.8 - t * 1.1) * low * 1.6
        const color = mix(hex('#fff3b8'), hex('#ff8a3f'), Math.floor(clamp((dy + sunR) / (sunR * 1.9)) * 7) / 7)
        rect(out, sunX - half, y, half * 2 + 1, 1, color)
      }
      scroll(out, clouds, Math.round(plain * 0.12), t * 0.8)
      paintFlash(out, lightning(t, storm) * 0.26, hex('#ffe6d6'), plain)
      // A flock crosses the sun
      for (let i = 0; i < 9; i++) {
        const row = Math.ceil(i / 2)
        const bx = ((t * 6 + w * 0.3) % (w + 120)) - 40 - row * 8
        const by = sunY - sunR * 0.55 + (i % 2 === 0 ? row : -row) * 4 + Math.sin(t * 0.4) * 4
        const flap = Math.round(Math.sin(t * 3.2 + i * 0.8) * 1.6)
        line(out, bx - 4, by - flap, bx, by, 1, hex('#5a1f3a'))
        line(out, bx, by, bx + 4, by - flap, 1, hex('#5a1f3a'))
      }
      overlay(out, land)

      animals.data.fill(0)
      const far = at(t, 2.2, w * 0.3 + 70)
      paintGiraffe(animals, Math.round(far), plain + 7, 0.44, 1, far, t + 3)
      overlay(out, animals)
      animals.data.fill(0)
      const herd = at(t, 2.8, w * 0.28 + 30)
      paintElephant(animals, Math.round(herd), shore - 6, 0.92, 1, herd, t)
      paintElephant(animals, Math.round(herd - 52), shore - 3, 0.5, 1, herd * 1.02, t + 2, true)
      const tall = at(t, 3.4, w * 0.72 + 70)
      paintGiraffe(animals, Math.round(tall), shore - 3, clamp(h / 250, 0.82, 1.12), 1, tall, t)
      overlay(out, animals)
      overlay(out, trees)

      reflect(out, shore, t, hex('#4a1a35'), { near: 0.24, far: 0.86, sway: 1 })
      for (let x = 0; x < w; x++) if (noise(x / 11, t * 0.15, 4) > 0.5) tint(out, x, shore, RIM, 0.6)
      for (let y = shore + 2; y < h; y += 2) {
        for (let x = 0; x < w; x++) if (noise(x / 22 + t * 0.05, y * 0.45, 52) > 0.73) tint(out, x, y, hex('#ffc27a'), 0.26)
      }
      // Rings where a fish came up
      const ring = (t % 7) / 7
      const ringX = cx - w * 0.14 + Math.floor(t / 7) % 3 * w * 0.13
      for (let a = 0; a < 40; a++) tint(out, ringX + Math.cos(a * 0.157) * ring * 26, shore + (h - shore) * 0.42 + Math.sin(a * 0.157) * ring * 7, hex('#ffd79a'), 0.6 * (1 - ring))

      overlay(out, bank)
      for (const { x, y, tall: length, lean, phase, color } of blades) {
        const sway = Math.sin(t * 0.9 + x * 0.03 + phase) * 1.4
        line(out, x, y, x + lean * 0.4, y - length * 0.55, 1, color)
        line(out, x + lean * 0.4, y - length * 0.55, x + lean + sway, y - length, 1, color)
      }
      paintRain(out, t, weather, hex('#ffdcc0'))
    },
  }
}
