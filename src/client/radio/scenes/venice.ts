/** Venecia: the last gondola of the day glides past the bridge. */
import {
  clamp,
  createClouds,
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
  scroll,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#14182c')
const STONE = hex('#dcb9b4')
const STONE_DARK = hex('#93758a')
const LIT = hex('#ffd28a')
const DEPTH = hex('#0f2e45')
const HAZE = hex('#c98d9c')

interface Front {
  wall: string
  shade: string
  shutter: string
  width: number
  tall: number
}

const FRONTS: readonly Front[] = [
  { wall: '#a3565a', shade: '#7b4052', shutter: '#3d6a68', width: 62, tall: 0.94 },
  { wall: '#c98966', shade: '#9a6259', shutter: '#4b5a72', width: 50, tall: 0.8 },
  { wall: '#7f5a7a', shade: '#5e4568', shutter: '#b4705f', width: 70, tall: 1 },
  { wall: '#b9727a', shade: '#8a5369', shutter: '#3f5f76', width: 54, tall: 0.86 },
  { wall: '#d6a078', shade: '#a67064', shutter: '#6a4a5c', width: 60, tall: 0.74 },
  { wall: '#8f5060', shade: '#6b3e56', shutter: '#4b7a74', width: 66, tall: 0.9 },
]

/** A pointed window, 7 pixels wide. */
const paintWindow = (p: Pixels, x: number, y: number, tall: number, front: Front, lit: boolean, shutters: boolean) => {
  const glass = lit ? LIT : hex('#2b2a4a')
  rect(p, x - 1, y, 9, tall, STONE_DARK)
  rect(p, x, y - 2, 7, 2, STONE_DARK)
  rect(p, x + 2, y - 4, 3, 2, STONE_DARK)
  rect(p, x, y, 7, tall - 1, glass)
  rect(p, x + 1, y - 2, 5, 2, glass)
  rect(p, x + 3, y - 3, 1, 1, glass)
  rect(p, x + 3, y, 1, tall - 1, mix(glass, INK, 0.45))
  rect(p, x, y + 5, 7, 1, mix(glass, INK, 0.3))
  if (lit) rect(p, x, y, 3, 4, hex('#ffe9ba'))
  rect(p, x - 2, y + tall - 1, 11, 1, STONE)
  if (shutters) {
    for (const dx of [-5, 9]) {
      rect(p, x + dx, y, 3, tall - 1, hex(front.shutter))
      rect(p, x + dx, y, 1, tall - 1, mix(hex(front.shutter), STONE, 0.25))
    }
  }
}

/** A house with its feet in the water. Returns where its door is. */
const paintHouse = (p: Pixels, x: number, base: number, front: Front, tall: number, seed: number): number => {
  const rng = createRng(seed)
  const { width } = front
  const wall = hex(front.wall)
  const shade = hex(front.shade)
  const top = base - tall
  rect(p, x, top, width, tall, wall)
  // Plaster that fell off and the last light from the left
  for (let y = top; y < base; y++) {
    for (let dx = 0; dx < width; dx++) {
      const worn = noise((x + dx) / 11, y / 8, seed) + clamp((y - base + 40) / 70) * 0.4
      if (worn > 0.76) rect(p, x + dx, y, 1, 1, dither(dx, y) > 0.5 ? shade : mix(wall, shade, 0.6))
      if (dx > width - 9 && dither(dx, y) < (dx - width + 9) / 11) rect(p, x + dx, y, 1, 1, shade)
    }
  }
  rect(p, x, top, 1, tall, mix(wall, STONE, 0.45))
  // Cornice, roof and one of those chimneys that open at the top
  rect(p, x - 2, top - 2, width + 4, 3, STONE)
  for (let dx = 1; dx < width; dx += 4) rect(p, x + dx, top + 1, 2, 2, STONE_DARK)
  poly(p, [[x - 3, top - 2], [x + 5, top - 9], [x + width - 5, top - 9], [x + width + 3, top - 2]], hex('#7a4453'))
  for (let dx = 2; dx < width; dx += 4) rect(p, x + dx, top - 7, 1, 5, hex('#96586a'))
  const chimney = x + Math.round(width * (0.25 + rng() * 0.45))
  rect(p, chimney, top - 20, 5, 13, shade)
  poly(p, [[chimney, top - 20], [chimney + 5, top - 20], [chimney + 8, top - 27], [chimney - 3, top - 27]], wall)
  rect(p, chimney - 3, top - 28, 11, 1, STONE)

  // Floors
  const columns = Math.floor((width - 10) / 18)
  const step = (width - 8) / columns
  const floors = Math.max(2, Math.floor((tall - 38) / 30))
  for (let row = 0; row < floors; row++) {
    const y = top + 15 + row * ((tall - 42) / floors)
    const noble = row === floors - 1
    for (let i = 0; i < columns; i++) {
      const wx = Math.round(x + 4 + step * (i + 0.5) - 3)
      paintWindow(p, wx, Math.round(y), noble ? 19 : 15, front, rng() < (noble ? 0.6 : 0.3), step > 17 && !noble)
    }
    if (noble) {
      // The main floor has a balcony
      const by = Math.round(y) + 18
      rect(p, x + 5, by, width - 10, 2, STONE)
      for (let dx = 7; dx < width - 6; dx += 3) rect(p, x + dx, by - 6, 1, 6, STONE)
      rect(p, x + 5, by - 7, width - 10, 1, STONE)
      for (const dx of [9, width - 13]) rect(p, x + dx, by + 2, 4, 2, STONE_DARK)
    }
    rect(p, x, Math.round(y) - 8, width, 1, mix(wall, STONE, 0.28))
  }

  // Water door, steps and the green line the tide leaves
  const door = x + Math.round(width * (0.3 + rng() * 0.4))
  rect(p, door - 7, base - 20, 15, 20, STONE)
  ellipse(p, door, base - 20, 7, 6, STONE)
  rect(p, door - 5, base - 20, 11, 20, INK)
  ellipse(p, door, base - 20, 5, 4, INK)
  if (rng() < 0.6) {
    rect(p, door - 4, base - 20, 9, 11, hex('#b9744f'))
    ellipse(p, door, base - 20, 4, 3, hex('#d99a5e'))
    for (const dx of [-2, 1, 4]) rect(p, door + dx - 1, base - 24, 1, 15, INK)
  }
  for (let y = base - 7; y < base; y++) {
    for (let dx = 0; dx < width; dx++) if (Math.abs(x + dx - door) > 7 && (y - base + 8) / 8 > dither(dx, y)) rect(p, x + dx, y, 1, 1, hex('#2f5257'))
  }
  rect(p, door - 9, base - 2, 19, 2, STONE_DARK)
  return door
}

const paintPole = (p: Pixels, x: number, base: number, tall: number, color: Color) => {
  for (let y = 0; y < tall; y++) rect(p, x, base - y, 3, 1, Math.floor((y + 1) / 4) % 2 === 0 ? color : hex('#f3ded6'))
  for (let y = 0; y < tall; y++) tint(p, x + 2, base - y, INK, 0.35)
  rect(p, x - 1, base - tall - 1, 5, 2, color)
  disc(p, x + 1, base - tall - 3, 1, LIT)
}

const HULL = 72

/** The gondola, its two passengers and the gondolier at the stern. `y` is the water. */
const paintGondola = (out: Pixels, x: number, y: number, t: number) => {
  const stroke = Math.sin(t * 1.05)
  const black = hex('#171629')
  const edge = hex('#4a4468')
  const sheer = (u: number) => -7 - 21 * Math.abs(u / HULL) ** 3.4
  for (let u = -HULL; u <= HULL; u++) {
    const bottom = -17 * Math.abs(u / HULL) ** 5
    const top = Math.round(sheer(u))
    rect(out, x + u, y + top, 1, Math.round(bottom) - top + 1, black)
    rect(out, x + u, y + top, 1, 1, Math.abs(u) < 52 ? hex('#b98a5a') : edge)
    if (Math.abs(u) < 58) rect(out, x + u, y - 3, 1, 1, hex('#2b2946'))
  }
  // The iron comb at the bow
  const bow = x + HULL
  const steel = hex('#dfe3ee')
  line(out, bow - 1, y - 27, bow + 3, y - 15, 2, steel)
  poly(out, [[bow - 2, y - 28], [bow + 1, y - 34], [bow + 7, y - 33], [bow + 7, y - 29], [bow + 2, y - 27]], steel)
  for (let i = 0; i < 5; i++) rect(out, bow + 3, y - 26 + i * 3, 4 - (i > 3 ? 1 : 0), 1, steel)
  // Curl at the stern
  line(out, x - HULL, y - 28, x - HULL - 3, y - 34, 2, black)
  rect(out, x - HULL - 2, y - 36, 4, 2, LIT)

  // Red seat with a couple leaning on each other
  const sway = Math.sin(t * 0.5) > 0.4 ? 1 : 0
  poly(out, [[x - 15, y - 7], [x - 18, y - 21], [x - 13, y - 23], [x - 8, y - 7]], hex('#b3323f'))
  line(out, x - 18, y - 21, x - 13, y - 23, 1, hex('#f0a35e'))
  rect(out, x - 11, y - 10, 24, 4, hex('#b3323f'))
  for (const [dx, coat, hair, skin] of [[-4, '#3f7f8a', '#2a1c26', '#c98a68'], [5, '#e9c07a', '#8a4630', '#eeb48c']] as const) {
    poly(out, [[x + dx - 5, y - 7], [x + dx - 5, y - 16], [x + dx - 2, y - 19], [x + dx + 3, y - 19], [x + dx + 5, y - 15], [x + dx + 6, y - 7]], hex(coat))
    ellipse(out, x + dx + 1, y - 23 + sway, 3, 4, hex(skin))
    ellipse(out, x + dx - 1, y - 25 + sway, 4, 3, hex(hair))
    rect(out, x + dx - 4, y - 25 + sway, 3, 5, hex(hair))
    rect(out, x + dx + 3, y - 23 + sway, 1, 1, INK)
  }
  rect(out, x + 9, y - 10, 11, 4, hex('#39406b'))

  // Lantern
  rect(out, x + 48, y - 17, 1, 8, edge)
  rect(out, x + 47, y - 21, 3, 4, hex('#ffe6a8'))
  glow(out, x + 48, y - 19, 16, 16, LIT, 0.55)

  // Gondolier: leans into every stroke
  const gx = x - 50
  const deck = y - 12
  const lean = Math.round(stroke * 2)
  line(out, gx - 3, deck - 16, gx - 5, deck, 4, hex('#1f2544'))
  line(out, gx + 2, deck - 16, gx + 4, deck, 4, hex('#2b3358'))
  rect(out, gx - 7, deck - 1, 6, 2, INK)
  rect(out, gx + 3, deck - 1, 6, 2, INK)
  for (let i = 0; i < 16; i++) {
    const shift = Math.round((lean * i) / 16)
    const half = i > 13 ? 4 : 5
    rect(out, gx - half + shift, deck - 16 - i, half * 2 + 1, 1, i % 4 < 2 ? hex('#f6ebe2') : hex('#3a4f86'))
    rect(out, gx - half + shift, deck - 16 - i, 2, 1, i % 4 < 2 ? hex('#c9b3bb') : hex('#2b3a68'))
  }
  rect(out, gx - 5, deck - 18, 11, 2, hex('#c23b45'))
  const hx = gx + lean + 1
  const hy = deck - 37
  rect(out, hx - 1, hy + 3, 3, 3, hex('#b0735a'))
  ellipse(out, hx, hy, 3, 4, hex('#d9976f'))
  rect(out, hx + 3, hy, 2, 1, hex('#d9976f'))
  rect(out, hx + 2, hy - 1, 1, 1, INK)
  rect(out, hx + 1, hy + 2, 2, 1, hex('#8f4640'))
  rect(out, hx - 3, hy - 1, 2, 4, hex('#3a2028'))
  rect(out, hx - 7, hy - 4, 15, 2, hex('#f0cf8c'))
  rect(out, hx - 4, hy - 7, 8, 3, hex('#f0cf8c'))
  rect(out, hx - 4, hy - 5, 8, 1, hex('#c23b45'))
  // Oar, over the near side
  const handX = gx + 11 + lean * 2
  const handY = deck - 23 + Math.round(stroke)
  const tipX = gx - 24 + stroke * 12
  line(out, handX + 5, handY - 5, tipX, y + 8, 1, hex('#b98a5a'))
  line(out, tipX + 5, y + 3, tipX - 1, y + 9, 3, hex('#8d6248'))
  line(out, gx + 4 + lean, deck - 28, handX, handY, 3, hex('#f6ebe2'))
  line(out, gx - 3 + lean, deck - 27, handX - 7, handY + 7, 3, hex('#c9b3bb'))
  ellipse(out, handX, handY, 1, 1, hex('#d9976f'))
  ellipse(out, handX - 7, handY + 7, 1, 1, hex('#d9976f'))
}

export const createVenice: SceneFactory = (w, h) => {
  const water = Math.round(h * 0.7)
  const cx = Math.round(w / 2)
  const tall = Math.round(clamp(h * 0.52, 100, 168))
  const gap = Math.round(Math.min(128, w * 0.42))
  const left = cx - Math.round(gap * 0.5)
  const right = left + gap

  const sky = createPixels(w, h)
  gradient(sky, 0, water, ['#1f3a63', '#35608a', '#6f8dab', '#c79bb0', '#f0a8a2', '#ffcf9f'], 20)
  const stars = createStars(w, Math.round(h * 0.3), 23, 0.5)
  glow(sky, cx + 4, water - 12, gap * 0.95, 84, hex('#ffe9b8'), 0.55)
  const clouds = createClouds(w, Math.round(h * 0.3), 71, 0.36, (y, density) => mix(hex('#a97d9f'), hex('#f8b7a6'), clamp(y / (h * 0.3) + density * 2)))

  const town = createPixels(w, h)
  // Far across the lagoon: domes and a bell tower
  const far = hex('#a9788f')
  const farLight = hex('#dba0a0')
  const dome = cx - Math.round(gap * 0.16)
  rect(town, left - 4, water - 15, gap + 8, 15, mix(far, HAZE, 0.5))
  for (let x = left - 4; x < right + 4; x += 9) rect(town, x, water - 19 - ((x * 7) % 5), 8, 8, mix(far, HAZE, 0.5))
  rect(town, dome - 17, water - 62, 35, 62, far)
  ellipse(town, dome, water - 66, 16, 17, far)
  for (let dy = -15; dy < 0; dy++) rect(town, dome - Math.round(13 * Math.sqrt(1 - (dy / 17) ** 2)), water - 66 + dy, 3, 1, farLight)
  rect(town, dome - 18, water - 66, 37, 2, farLight)
  rect(town, dome - 2, water - 91, 5, 9, far)
  disc(town, dome, water - 92, 2, far)
  rect(town, dome, water - 99, 1, 6, far)
  for (let i = -2; i <= 2; i++) rect(town, dome + i * 7 - 1, water - 60, 3, 7, mix(far, INK, 0.3))
  const tower = cx + Math.round(gap * 0.26)
  rect(town, tower - 5, water - 88, 11, 88, far)
  rect(town, tower - 5, water - 88, 2, 88, farLight)
  rect(town, tower - 7, water - 90, 15, 2, farLight)
  for (const dx of [-3, 1]) rect(town, tower + dx, water - 86, 3, 8, mix(far, INK, 0.35))
  poly(town, [[tower - 6, water - 90], [tower + 7, water - 90], [tower + 1, water - 112], [tower, water - 112]], hex('#6d8a92'))
  rect(town, tower, water - 117, 1, 6, LIT)

  // Two banks of houses; they keep going as far as the window does
  const doors: number[] = []
  for (let x = left, i = 0; x > -4; i++) {
    const front = FRONTS[i % FRONTS.length]!
    x -= front.width
    doors.push(paintHouse(town, x, water, front, Math.round(tall * front.tall), 11 + i))
  }
  for (let x = right, i = 2; x < w + 4; i++) {
    const front = FRONTS[(i * 5) % FRONTS.length]!
    doors.push(paintHouse(town, x, water, front, Math.round(tall * front.tall * 0.97), 40 + i))
    x += front.width
  }

  // ── The bridge ──
  const half = gap / 2
  const mid = left + half
  const deckAt = (x: number) => Math.round(water - 30 - 15 * (1 - clamp(Math.abs(x - mid) / (half + 7)) ** 1.8))
  const arch = half - 9
  for (let x = left - 7; x <= right + 7; x++) {
    const u = (x - mid) / arch
    const opening = Math.abs(u) < 1 ? water - Math.round(34 * Math.sqrt(1 - u * u)) : water
    const top = deckAt(x)
    for (let y = top; y < opening; y++) {
      if (x < 0 || x >= w) continue
      const course = (y - top) % 6 === 5 || (x + Math.floor((y - top) / 6) * 5) % 11 === 0
      town.data[y * w + x] = opening - y <= 3 ? STONE : course ? STONE_DARK : mix(STONE, hex('#a98596'), 0.55 + dither(x, y) * 0.25)
    }
    rect(town, x, top - 1, 1, 2, STONE)
    rect(town, x, top - 11, 1, 2, hex('#f0d2c6'))
    if ((x - Math.round(mid)) % 4 === 0) rect(town, x, top - 9, 2, 8, STONE)
  }
  // A lion's head over the arch
  disc(town, mid, water - 39, 3, hex('#f0d2c6'))
  rect(town, mid - 1, water - 40, 1, 1, INK)
  rect(town, mid + 1, water - 40, 1, 1, INK)

  for (const [i, door] of doors.entries()) {
    const color = [hex('#c23b45'), hex('#2f6f9c'), hex('#3d8a78')][i % 3]!
    paintPole(town, door - 15, water, 23, color)
    paintPole(town, door + 13, water, 19, color)
  }
  const lamps = [left - 8, right + 8].map((x) => ({ x, y: deckAt(x) - 27 }))
  for (const { x, y } of lamps) {
    rect(town, x, y, 1, 26, INK)
    rect(town, x - 1, y + 14, 3, 1, INK)
    rect(town, x - 2, y - 6, 5, 6, hex('#ffd9b0'))
    rect(town, x - 1, y - 6, 2, 6, hex('#fff3d6'))
    poly(town, [[x - 3, y - 6], [x + 4, y - 6], [x + 1, y - 9], [x, y - 9]], INK)
  }

  const sprite = createPixels(168, 78)
  const line0 = 72

  const paintWalker = (out: Pixels, x: number, way: 1 | -1, coat: Color, t: number, wet: boolean) => {
    const y = deckAt(x) - 1
    const step = Math.sin(t * 3.4 + x * 0.05) > 0 ? 1 : 0
    poly(out, [[x - 3, y - 5], [x - 3, y - 15], [x, y - 17], [x + 3, y - 15], [x + 4, y - 5]], coat)
    rect(out, x - 2 + step, y - 5, 2, 5, INK)
    rect(out, x + 1 - step, y - 5, 2, 5, INK)
    disc(out, x, y - 20, 2, hex('#4a2a30'))
    rect(out, x + way, y - 20, 2, 2, hex('#e2a98c'))
    if (wet) {
      poly(out, [[x - 9, y - 22], [x - 5, y - 27], [x, y - 29], [x + 6, y - 27], [x + 10, y - 22]], mix(coat, hex('#ffffff'), 0.3))
      rect(out, x + way * 2, y - 22, 1, 10, INK)
    }
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(sky.data)
      if (weather === 0) paintStars(out, stars, t, hex('#ffeede'))
      scroll(out, clouds, Math.round(h * 0.1), t * 1.1)
      if (weather > 0) for (let i = 0; i < water * w; i++) out.data[i] = mix(out.data[i]!, hex('#52658a'), 0.4 * weather)
      paintFlash(out, lightning(t, storm) * 0.26, hex('#ffeef2'), water)
      // Gulls over the lagoon
      if (weather === 0) {
        for (let i = 0; i < 4; i++) {
          const gx = ((t * 5 + i * 17 + 30) % (w + 60)) - 30
          const gy = h * 0.24 + i * 6 + Math.sin(t * 0.7 + i) * 3
          const flap = Math.sin(t * 5 + i * 2) > 0 ? 1 : 0
          rect(out, gx - 3, gy - flap, 2, 1, hex('#f6dcd6'))
          rect(out, gx - 1, gy, 2, 1, hex('#f6dcd6'))
          rect(out, gx + 1, gy - flap, 2, 1, hex('#f6dcd6'))
        }
      }
      overlay(out, town)
      for (const [speed, offset, color] of [[4, 20, '#c9584c'], [-3, 60, '#3f8f92']] as const) {
        const span = gap + 90
        const at = (((t * speed + offset) % span) + span) % span
        if (at < gap - 4) paintWalker(out, Math.round(left + 2 + at), speed > 0 ? 1 : -1, hex(color), t, weather > 0)
      }
      for (const { x, y } of lamps) glow(out, x, y - 3, 34, 34, hex('#ffb88a'), 0.4)

      reflect(out, water, t, DEPTH, { near: 0.26, far: 0.9, sway: 1.2 })
      // Long ripples hold the colors of the sky
      for (let y = water + 2; y < h; y += 2) {
        const k = (y - water) / (h - water)
        for (let x = 0; x < w; x++) {
          const n = noise(x / (18 + k * 30) + t * 0.05, y * 0.37 - t * 0.12, 31)
          if (n > 0.69) tint(out, x, y, hex('#ffb9a8'), 0.22 * (1 - k * 0.7))
          else if (n < 0.22) tint(out, x, y, hex('#081c30'), 0.3)
        }
      }

      // The gondola is painted apart so that the water can mirror it
      const span = w + 220
      const gx = Math.round(((t * 5.5 + w * 0.4 + 80) % span) - 110)
      const gy = water + Math.round((h - water) * 0.4)
      const bob = Math.sin(t * 0.9) > 0.3 ? 1 : 0
      sprite.data.fill(0)
      paintGondola(sprite, 84, line0 - 9, t)
      for (let sy = 0; sy < sprite.h; sy++) {
        const depth = line0 - 9 - sy
        if (depth <= 0) continue
        const y = gy + bob + Math.round(depth * 0.8)
        if (y >= h) continue
        const shift = Math.round(Math.sin(y * 0.8 + t * 1.3) * (0.8 + depth * 0.03))
        for (let sx = 0; sx < sprite.w; sx++) {
          const color = sprite.data[sy * sprite.w + sx]!
          const x = gx - 84 + sx + shift
          if (color !== 0 && x >= 0 && x < w) tint(out, x, y, mix(color, DEPTH, 0.45), 0.72 - depth * 0.009)
        }
      }
      for (let sy = 0; sy < sprite.h; sy++) {
        const y = gy + bob + sy - (line0 - 9)
        if (y >= h) break
        for (let sx = 0; sx < sprite.w; sx++) {
          const color = sprite.data[sy * sprite.w + sx]!
          const x = gx - 84 + sx
          if (color !== 0 && x >= 0 && x < w) out.data[y * w + x] = color
        }
      }
      // Wake
      for (let i = 0; i < 46; i++) {
        const fade = 1 - i / 46
        tint(out, gx - HULL + 14 - i, gy + 1 + Math.round(i * 0.16), hex('#ffd9cc'), 0.5 * fade)
        tint(out, gx + HULL - 16 - i * 1.6, gy + 2 + Math.round(Math.sin(i * 0.4 + t) * 0.6), hex('#ffd9cc'), 0.34 * fade)
      }
      paintRain(out, t, weather, hex('#e6e0f2'))
    },
  }
}
