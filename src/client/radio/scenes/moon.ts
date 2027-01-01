/** Luna: an astronaut takes a break to watch the Earth turn. */
import {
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
  paintStars,
  rect,
  terrain,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

const MAP_W = 256
const MAP_H = 96

/** Oceans, continents and ice caps, wrapped around horizontally. */
const createMap = (): Pixels => {
  const map = createPixels(MAP_W, MAP_H)
  for (let y = 0; y < MAP_H; y++) {
    const lat = Math.abs(y / MAP_H - 0.5) * 2
    for (let x = 0; x < MAP_W; x++) {
      const land = noise(x / 32, y / 22, 77, 8) * 0.64 + noise(x / 8, y / 7, 78, 32) * 0.36
      let color = land > 0.5 ? hex('#2a82bf') : hex('#1a63a8')
      if (land > 0.56) color = land > 0.7 ? hex('#b3a264') : hex('#4f9a5d')
      if (lat + land * 0.25 > 1) color = hex('#e9f6fb')
      map.data[y * MAP_W + x] = color
    }
  }
  return map
}

const createEarth = (radius: number) => {
  const map = createMap()
  const points: { dx: number; dy: number; u: number; v: number; light: number }[] = []
  const tilt = 0.4
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = dx / (radius + 0.4)
      const ny = dy / (radius + 0.4)
      const d = nx * nx + ny * ny
      if (d > 1) continue
      const nz = Math.sqrt(1 - d)
      const rx = nx * Math.cos(tilt) + ny * Math.sin(tilt)
      const ry = ny * Math.cos(tilt) - nx * Math.sin(tilt)
      points.push({
        dx,
        dy,
        u: (Math.atan2(rx, nz) / (Math.PI * 2)) * MAP_W,
        v: clamp(Math.floor((Math.asin(ry) / Math.PI + 0.5) * MAP_H), 0, MAP_H - 1),
        light: -nx * 0.72 - ny * 0.42 + nz * 0.55,
      })
    }
  }
  return (out: Pixels, x: number, y: number, t: number) => {
    const turn = MAP_W - ((t * 1.1) % MAP_W)
    for (const { dx, dy, u, v, light } of points) {
      const mu = Math.floor(u + turn + MAP_W) % MAP_W
      let color = map.data[v * MAP_W + mu]!
      const cloud = noise((u + turn * 0.8 + 512) / 15, v / 5 + Math.sin(u / 20) * 0.6, 91)
      if (cloud > 0.58) color = mix(color, hex('#ffffff'), cloud > 0.66 ? 0.9 : 0.5)
      const shade = Math.floor(clamp(light * 1.7 + 0.1) * 5 + dither(dx + 128, dy + 128)) / 5
      dot(out, x + dx, y + dy, mix(hex('#061026'), color, clamp(shade)))
    }
  }
}

const paintAstronaut = (out: Pixels, x: number, y: number, t: number) => {
  const suit = hex('#dfe4ee')
  const shade = hex('#8f98b3')
  const dark = hex('#4b5270')
  // Life support backpack, body, and the arm that holds them up
  rect(out, x - 9, y - 24, 6, 15, shade)
  rect(out, x - 9, y - 24, 1, 15, suit)
  rect(out, x - 4, y - 22, 9, 15, suit)
  rect(out, x + 3, y - 20, 2, 13, shade)
  rect(out, x, y - 17, 3, 3, hex('#e2674f'))
  line(out, x - 3, y - 19, x - 8, y - 4, 3, suit)
  line(out, x - 7, y - 10, x - 8, y - 4, 2, shade)
  // Legs hang over the edge and swing a little
  for (const side of [1, 0]) {
    const swing = Math.sin(t * 1.1 + side * 2.2) * 2
    const color = side === 1 ? shade : suit
    line(out, x, y - 7 + side, x + 11 + side, y - 7 + side, 4, color)
    line(out, x + 11 + side, y - 7, x + 11 + side + swing, y + 3, 3, color)
    rect(out, x + 9 + side + swing, y + 3, 6, 3, dark)
  }
  // The helmet follows the Earth
  const nod = Math.sin(t * 0.35) > 0.6 ? 1 : 0
  disc(out, x + 1, y - 29 + nod, 7, suit)
  ellipse(out, x + 4, y - 29 + nod, 4, 4, hex('#1a2a52'))
  rect(out, x + 4, y - 32 + nod, 3, 2, hex('#74b6e6'))
  rect(out, x + 6, y - 30 + nod, 1, 2, hex('#74b6e6'))
  rect(out, x - 5, y - 31 + nod, 1, 5, shade)
}

export const createMoon: SceneFactory = (w, h) => {
  const size = Math.min(w, h)
  const ground = Math.round(h * 0.72)
  const radius = Math.round(size * 0.19)
  const earthX = Math.round(w * 0.64)
  const earthY = Math.round(ground - size * 0.4)
  const paintEarth = createEarth(radius)

  const sky = createPixels(w, h)
  gradient(sky, 0, ground, ['#03040c', '#060818', '#0a0e26', '#101638'], 9)
  glow(sky, earthX, earthY, radius * 2.1, radius * 2.1, hex('#4f9ae0'), 0.34)
  // A thin blue line of air on the lit side
  for (let a = 0; a < Math.PI * 2; a += 0.01) {
    const light = -Math.cos(a) * 0.86 - Math.sin(a) * 0.5
    if (light > 0) tint(sky, earthX + Math.cos(a) * (radius + 1), earthY + Math.sin(a) * (radius + 1), hex('#7cc4f2'), light * 0.3)
  }
  const stars = createStars(w, ground, 15, 2.1).filter((s) => Math.hypot(s.x - earthX, s.y - earthY) > radius + 3)

  const land = createPixels(w, h)
  terrain(land, (x) => ground - 9 - noise(x / 50, 0, 4) * 24 - noise(x / 14, 0, 5) * 4, h, (x, y, top) =>
    mix(hex('#4a5072'), hex('#2e3353'), Math.floor(clamp((y - top) / 20) * 4 + dither(x, y)) / 5),
  )
  const crest = (x: number) => ground + 5 - noise(x / 80, 0, 11) * 13 - noise(x / 19, 0, 12) * 3
  const tones = ['#a7adc6', '#8087a6', '#5b6285', '#3c4264', '#242947', '#13162c', '#0b0d1e'].map(hex)
  terrain(land, crest, h, (x, y, top) => {
    const k = clamp((y - top) / (h - ground)) * 6.2 + (noise(x / 11, y / 4, 13) - 0.5) * 1.1
    return tones[clamp(Math.floor(k + dither(x, y)), 0, 6)]!
  })
  const rng = createRng(8)
  for (let i = 0; i < Math.round(w / 21); i++) {
    const depth = rng()
    const x = rng() * w
    const y = crest(x) + 9 + depth * (h - ground) * 0.62
    const rx = 4 + depth * 15 + rng() * 5
    const ry = rx * 0.27
    const fade = depth * 0.72
    ellipse(land, x, y + 1, rx + 1, ry + 1, mix(hex('#a7adc6'), hex('#13162c'), fade))
    ellipse(land, x, y, rx, ry, mix(hex('#3c4264'), hex('#090b1a'), fade))
    ellipse(land, x + rx * 0.16, y + ry * 0.36, rx * 0.72, ry * 0.5, mix(hex('#5b6285'), hex('#101328'), fade))
  }

  // Lunar module
  const lx = Math.round(w * 0.5 - Math.min(w * 0.3, 128))
  const ly = Math.round(crest(lx)) + 8
  const gold = hex('#d9a441')
  const goldDark = hex('#8a5f32')
  const metal = hex('#c3c9da')
  const metalDark = hex('#6f7796')
  for (const side of [-1, 1]) {
    line(land, lx + side * 14, ly - 22, lx + side * 27, ly - 2, 2, metalDark)
    line(land, lx + side * 14, ly - 11, lx + side * 24, ly - 7, 1, metalDark)
    rect(land, lx + side * 27 - 4, ly - 2, 9, 2, metal)
  }
  poly(land, [[lx - 5, ly - 9], [lx + 6, ly - 9], [lx + 9, ly - 3], [lx - 8, ly - 3]], hex('#3a3f5e'))
  poly(land, [[lx - 19, ly - 22], [lx - 14, ly - 26], [lx + 15, ly - 26], [lx + 20, ly - 22], [lx + 20, ly - 12], [lx + 15, ly - 8], [lx - 14, ly - 8], [lx - 19, ly - 12]], gold)
  for (let y = ly - 26; y < ly - 8; y++) {
    for (let x = lx - 18; x < lx + 20; x++) {
      if (land.data[y * w + x] !== gold) continue
      const fold = noise(x / 4, y / 3, 33)
      if (fold > 0.62) dot(land, x, y, hex('#f6d27c'))
      else if (fold < 0.36 || x > lx + 13) dot(land, x, y, goldDark)
    }
  }
  poly(land, [[lx - 13, ly - 27], [lx - 15, ly - 38], [lx - 9, ly - 47], [lx + 8, ly - 47], [lx + 14, ly - 38], [lx + 12, ly - 27]], metal)
  poly(land, [[lx + 4, ly - 27], [lx + 5, ly - 47], [lx + 8, ly - 47], [lx + 14, ly - 38], [lx + 12, ly - 27]], metalDark)
  poly(land, [[lx - 10, ly - 38], [lx - 7, ly - 43], [lx - 3, ly - 38]], hex('#ffd98a'))
  rect(land, lx - 4, ly - 36, 8, 9, hex('#3a3f5e'))
  for (let y = ly - 21; y < ly; y += 4) rect(land, lx - 4, y, 7, 1, metal)
  rect(land, lx - 4, ly - 21, 1, 21, metalDark)
  rect(land, lx + 2, ly - 21, 1, 21, metalDark)
  line(land, lx - 6, ly - 47, lx - 10, ly - 58, 1, metal)
  ellipse(land, lx - 11, ly - 58, 4, 2, metal)
  rect(land, lx + 4, ly - 54, 1, 7, metal)

  // The rock with the best view
  const rx = Math.round(w * 0.5 + Math.min(w * 0.06, 26))
  const ry = Math.round(crest(rx)) - 4
  poly(land, [[rx - 23, ry + 17], [rx - 18, ry + 3], [rx - 11, ry], [rx + 7, ry], [rx + 9, ry + 8], [rx + 14, ry + 17]], hex('#6a7194'))
  poly(land, [[rx + 1, ry + 2], [rx + 7, ry], [rx + 9, ry + 8], [rx + 14, ry + 17], [rx - 1, ry + 17]], hex('#3c4264'))
  line(land, rx - 17, ry + 2, rx - 11, ry, 1, hex('#b9bfd6'))
  rect(land, rx - 11, ry, 18, 1, hex('#b9bfd6'))
  // Footprints from the module
  for (let i = 0; i < 9; i++) {
    const x = lx + 20 + ((rx - lx - 46) * i) / 8
    rect(land, x, crest(x) + 13 + (i % 2) * 2 + Math.sin(i) * 1.5, 3, 1, hex('#242947'))
  }

  return {
    paint(out, t, { storm }) {
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#f4f6ff'))
      const flash = lightning(t, storm)
      paintEarth(out, earthX, earthY, t)
      // The storm is down there, on the night side
      if (flash > 0) for (let i = 0; i < 9; i++) tint(out, earthX + radius * 0.35 + (i % 3) * 2, earthY + radius * 0.3 + i / 3, hex('#eaf4ff'), flash)
      paintFlash(out, flash * 0.03, hex('#cfe2ff'), ground)
      const meteor = t % 23
      if (meteor < 0.8) {
        for (let i = 0; i < 16; i++) tint(out, w * 0.16 + meteor * 90 - i * 1.6, h * 0.12 + meteor * 34 - i * 0.6, hex('#ffffff'), (1 - i / 16) * (1 - meteor / 0.8))
      }
      // A satellite crossing in silence
      const orbit = (t * 2.4) % (w * 1.6)
      tint(out, orbit, h * 0.2 - orbit * 0.05, hex('#dfe9ff'), 0.7)
      overlay(out, land)
      if (t % 3 < 0.5) {
        rect(out, lx + 4, ly - 55, 1, 1, hex('#ff6a5a'))
        glow(out, lx + 4, ly - 55, 7, 7, hex('#ff6a5a'), 0.35)
      }
      paintAstronaut(out, rx, ry + 1, t)
    },
  }
}
