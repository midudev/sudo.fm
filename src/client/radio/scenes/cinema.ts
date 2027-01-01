/** Cine: last screening of the day, seen from the back rows. */
import {
  clamp,
  createPixels,
  createRng,
  createStars,
  disc,
  dither,
  glow,
  gradient,
  hex,
  mix,
  noise,
  overlay,
  paintStars,
  rect,
  terrain,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { pine } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#07050e')
const VELVET = hex('#6b1f33')
const VELVET_LIGHT = hex('#9c3044')
const VELVET_DARK = hex('#37121f')
const GOLD = hex('#d9a050')
const LAMP = hex('#ffc078')

// ─── The film ─────────────────────────────────────────────────────────────

interface Shot {
  /** Light that the shot throws over the room. */
  light: Color
  paint: (film: Pixels, t: number) => void
}

/** A rider crossing the desert at sunset. */
const createRider = (w: number, h: number): Shot => {
  const sky = createPixels(w, h)
  gradient(sky, 0, h, ['#7a3a5c', '#c9584c', '#f0924f', '#ffd07a'], 11)
  glow(sky, w * 0.62, h * 0.62, w * 0.4, h * 0.6, hex('#fff0b0'), 0.6)
  disc(sky, w * 0.62, h * 0.6, Math.round(h * 0.17), hex('#fff3c0'))
  const mesas = createPixels(w, h)
  for (const [at, half, top] of [[0.14, 0.1, 0.4], [0.3, 0.05, 0.5], [0.88, 0.13, 0.44]] as const) {
    poly(mesas, [[w * (at - half), h * 0.74], [w * (at - half * 0.7), h * top], [w * (at + half * 0.7), h * top], [w * (at + half), h * 0.74]], hex('#a04a4c'))
    poly(mesas, [[w * (at - half), h * 0.74], [w * (at - half * 0.7), h * top], [w * (at - half * 0.35), h * top], [w * (at - half * 0.4), h * 0.74]], hex('#7c3546'))
  }
  terrain(mesas, (x) => h * 0.72 + Math.sin(x / 31) * 2, h, hex('#7a3340'))
  terrain(mesas, (x) => h * 0.83 + Math.sin(x / 19 + 2) * 2, h, hex('#4a1d2e'))
  return {
    light: hex('#ffb070'),
    paint: (film, t) => {
      film.data.set(sky.data)
      overlay(film, mesas)
      const ground = Math.round(h * 0.86)
      const x = Math.round(w * 0.36 + Math.sin(t * 0.08) * w * 0.1)
      const bob = Math.sin(t * 6) > 0 ? 1 : 0
      const dark = hex('#1f0d1c')
      // Cactus slide by, much faster than the mesas
      for (let i = 0; i < 3; i++) {
        const at = w + 20 - ((t * 16 + i * (w * 0.45)) % (w + 60))
        rect(film, at, ground - 15, 3, 16, dark)
        rect(film, at - 5, ground - 11, 2, 5, dark)
        rect(film, at - 5, ground - 7, 5, 2, dark)
        rect(film, at + 6, ground - 13, 2, 6, dark)
        rect(film, at + 2, ground - 8, 5, 2, dark)
      }
      for (const [i, dx] of [-10, -7, 7, 10].entries()) {
        const swing = Math.sin(t * 6 + i * 1.7) * 4
        line(film, x + dx, ground - 11 - bob, x + dx + swing, ground, 2, dark)
      }
      ellipse(film, x, ground - 14 - bob, 13, 4, dark)
      // Neck up, nose down, ears and a bit of mane
      poly(film, [[x + 5, ground - 17 - bob], [x + 13, ground - 29 - bob], [x + 18, ground - 27 - bob], [x + 14, ground - 12 - bob]], dark)
      line(film, x + 16, ground - 28 - bob, x + 22, ground - 22 - bob, 4, dark)
      rect(film, x + 14, ground - 33 - bob, 2, 4, dark)
      rect(film, x + 8, ground - 25 - bob, 3, 2, dark)
      line(film, x - 12, ground - 15 - bob, x - 19, ground - 8 - bob, 2, dark)
      poly(film, [[x - 4, ground - 17 - bob], [x - 4, ground - 28 - bob], [x + 3, ground - 28 - bob], [x + 4, ground - 17 - bob]], dark)
      line(film, x, ground - 18 - bob, x + 4, ground - 9 - bob, 3, dark)
      line(film, x + 1, ground - 25 - bob, x + 9, ground - 21 - bob, 2, dark)
      disc(film, x, ground - 31 - bob, 3, dark)
      rect(film, x - 7, ground - 34 - bob, 15, 2, dark)
      rect(film, x - 3, ground - 37 - bob, 7, 3, dark)
      for (let i = 0; i < 9; i++) {
        const age = (t * 0.9 + i / 9) % 1
        tint(film, x - 12 - age * 26, ground - age * 7 - (i % 3), hex('#ffcf9a'), 0.6 * (1 - age))
      }
    },
  }
}

/** A tall ship under the moon. */
const createShip = (w: number, h: number): Shot => {
  const sky = createPixels(w, h)
  const sea = Math.round(h * 0.66)
  gradient(sky, 0, sea, ['#0f1d4a', '#1f3a78', '#4a74a8', '#9cc4cf'], 11)
  glow(sky, w * 0.3, h * 0.28, h * 0.6, h * 0.55, hex('#e6f4ff'), 0.5)
  disc(sky, w * 0.3, h * 0.28, Math.round(h * 0.13), hex('#f6fbff'))
  const stars = createStars(w, Math.round(h * 0.5), 12, 1.4)
  return {
    light: hex('#8fc0ff'),
    paint: (film, t) => {
      film.data.set(sky.data)
      paintStars(film, stars, t, hex('#ffffff'))
      const x = Math.round(w * 0.72 - ((t * 1.3) % (w * 0.3)))
      const y = sea + 3 + Math.round(Math.sin(t * 0.8) * 1.4)
      const hull = hex('#1a1c3a')
      const sail = hex('#dfe8ee')
      const shade = hex('#93a9c6')
      for (const [dx, tall] of [[-17, 34], [0, 42], [16, 32]] as const) {
        rect(film, x + dx, y - tall, 1, tall - 6, hull)
        for (const [from, to, half] of [[tall - 3, tall * 0.62, 8], [tall * 0.58, 12, 10]] as const) {
          poly(film, [[x + dx - half, y - from], [x + dx + half - 2, y - from], [x + dx + half, y - to], [x + dx - half - 3, y - to]], sail)
          poly(film, [[x + dx + 2, y - from], [x + dx + half - 2, y - from], [x + dx + half, y - to], [x + dx + 3, y - to]], shade)
        }
      }
      poly(film, [[x - 32, y - 11], [x - 18, y - 8], [x + 18, y - 8], [x + 30, y - 13], [x + 25, y + 3], [x - 22, y + 3]], hull)
      line(film, x - 31, y - 11, x - 44, y - 17, 1, hull)
      for (let i = 0; i < 6; i++) rect(film, x - 16 + i * 7, y - 5, 2, 2, hex('#ffcf87'))
      // Waves
      for (let wy = sea; wy < h; wy++) {
        const k = (wy - sea) / (h - sea)
        for (let wx = 0; wx < w; wx++) {
          const crest = noise(wx / (9 + k * 16) + t * 0.35, wy / 2.4 - t * 0.25, 33)
          const moon = Math.abs(wx - w * 0.3) < 4 + k * 14 && crest > 0.52
          film.data[wy * w + wx] = moon ? hex('#dff0fa') : crest > 0.66 ? hex('#5a8fbf') : mix(hex('#27508c'), hex('#0e1f4c'), Math.floor(k * 5 + dither(wx, wy)) / 5)
        }
      }
    },
  }
}

/** Two people dancing in the snow, under a street lamp. */
const createDance = (w: number, h: number): Shot => {
  const set = createPixels(w, h)
  const ground = Math.round(h * 0.84)
  gradient(set, 0, ground, ['#1a1440', '#3a2a66', '#6b4a8a', '#a8709a'], 11)
  for (let i = 0; i < 14; i++) pine(set, Math.round((i / 13) * w), ground, h * (0.24 + ((i * 7) % 5) * 0.05), hex('#33265c'), hex('#8f86c0'))
  rect(set, 0, ground, w, h - ground, hex('#cfc4e6'))
  for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) if ((y - ground) / (h - ground) > dither(x, y)) set.data[y * w + x] = hex('#8f83bc')
  const lamp = Math.round(w * 0.5) + 27
  glow(set, lamp, ground - 46, h * 0.6, h * 0.56, hex('#ffd9a0'), 0.7)
  glow(set, lamp - 12, ground + 3, 62, 12, hex('#fff0cc'), 0.8, ground - 2)
  rect(set, lamp, ground - 44, 2, 46, INK)
  rect(set, lamp - 2, ground - 2, 6, 4, INK)
  rect(set, lamp - 3, ground - 53, 8, 9, hex('#fff3cf'))
  rect(set, lamp - 4, ground - 55, 10, 2, INK)
  const rng = createRng(6)
  const flakes = Array.from({ length: 46 }, () => ({ x: rng() * w, y: rng() * h, speed: 4 + rng() * 5 }))
  return {
    light: hex('#e6b0ff'),
    paint: (film, t) => {
      film.data.set(set.data)
      // They turn slowly: who is in front changes places
      const turn = Math.cos(t * 0.55)
      const mid = Math.round(w * 0.5 - 6 + Math.sin(t * 0.3) * 6)
      const sway = Math.round(Math.sin(t * 1.1))
      const reach = Math.round(5 * turn)
      const y = ground + 4
      const couple = [
        { at: mid - reach, color: hex('#241a3c'), dress: false },
        { at: mid + reach + Math.sign(turn || 1) * 2, color: hex('#d8415a'), dress: true },
      ]
      if (Math.sin(t * 0.55) > 0) couple.reverse()
      for (const { at, color, dress } of couple) {
        const x = at + sway
        if (dress) {
          const flare = 7 + Math.round(Math.abs(Math.sin(t * 0.55)) * 3)
          rect(film, x - 2, y - 4, 1, 4, hex('#f0c0a0'))
          rect(film, x + 1, y - 4, 1, 4, hex('#f0c0a0'))
          poly(film, [[x - 3, y - 17], [x + 4, y - 17], [x + flare, y - 4], [x - flare, y - 4]], color)
          rect(film, x - 3, y - 25, 6, 9, color)
          disc(film, x, y - 29, 3, hex('#5a2f2a'))
          rect(film, x - 2, y - 29, 4, 7, hex('#5a2f2a'))
        } else {
          rect(film, x - 3, y - 15, 3, 15, color)
          rect(film, x + 1, y - 15, 3, 15, color)
          poly(film, [[x - 5, y - 13], [x - 4, y - 27], [x + 5, y - 27], [x + 6, y - 13]], color)
          disc(film, x, y - 31, 3, hex('#3a2434'))
          rect(film, x - 2, y - 27, 4, 1, hex('#e2a07a'))
        }
      }
      // Hands held to one side
      const hold = Math.sign(turn || 1)
      line(film, mid + sway + hold * 4, y - 23, mid + sway + hold * 12, y - 26, 2, hex('#5a2f52'))
      for (const [i, flake] of flakes.entries()) {
        const fy = (flake.y + t * flake.speed) % h
        rect(film, (((flake.x + Math.sin(t * 0.5 + i) * 5) % w) + w) % w, fy, 1, 1, hex('#ffffff'))
      }
    },
  }
}

// ─── The room ─────────────────────────────────────────────────────────────

const SHOT = 19
const BLEND = 3

/** Somebody in the audience: only a head and shoulders against the light. */
interface Viewer {
  x: number
  y: number
  size: number
  hair: number
  phase: number
}

export const createCinema: SceneFactory = (w, h) => {
  const cx = Math.round(w / 2)
  const screenW = Math.round(Math.min(w * 0.74, 250))
  const screenH = Math.round(screenW * 0.46)
  const left = cx - Math.round(screenW / 2)
  const top = Math.round(Math.max(20, h * 0.15))
  const low = top + screenH
  const stage = low + 15

  const shots = [createRider(screenW, screenH), createShip(screenW, screenH), createDance(screenW, screenH)]
  const film = createPixels(screenW, screenH)
  const next = createPixels(screenW, screenH)

  // ── Walls, curtains and ceiling ──
  const room = createPixels(w, h)
  gradient(room, 0, h, ['#0a0714', '#150c1f', '#1b0f22', '#120a18'], 10)
  const curtain = (from: number, to: number) => {
    for (let x = from; x < to; x++) {
      const fold = Math.sin(x * 0.62) + Math.sin(x * 0.27) * 0.6
      for (let y = top - 14; y < stage; y++) {
        if (x < 0 || x >= w || y < 0) continue
        const k = fold + (dither(x, y) - 0.5) * 0.7
        room.data[y * w + x] = k > 0.55 ? VELVET_LIGHT : k > -0.4 ? VELVET : VELVET_DARK
      }
    }
  }
  curtain(left - 54, left - 4)
  curtain(left + screenW + 4, left + screenW + 54)
  // Scalloped valance
  for (let x = left - 54; x < left + screenW + 54; x++) {
    const swag = Math.abs(Math.sin(((x - cx) * Math.PI) / 34))
    const drop = 7 + swag * 7
    for (let y = top - 18; y < top - 18 + drop; y++) {
      if (x < 0 || x >= w || y < 0) continue
      room.data[y * w + x] = y > top - 20 + drop ? GOLD : Math.sin(x * 0.7) > 0.1 ? VELVET : VELVET_DARK
    }
  }
  rect(room, left - 56, top - 20, screenW + 112, 3, mix(GOLD, INK, 0.35))
  rect(room, left - 56, top - 20, screenW + 112, 1, GOLD)
  // Side walls: panels and a lamp on each one
  const sconces: { x: number; y: number }[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const edge = cx + side * (screenW / 2 + 62 + i * 46)
      const from = side === 1 ? edge : edge - 38
      if (from > w || from + 38 < 0) continue
      rect(room, from, top - 4, 38, stage - top - 4, hex('#22122a'))
      rect(room, from + 2, top - 2, 34, stage - top - 8, hex('#1a0e22'))
      sconces.push({ x: Math.round(from + 19), y: top + Math.round(screenH * 0.42) })
    }
  }
  // On narrow screens the lamps go over the curtain
  if (sconces.length === 0) for (const side of [-1, 1]) sconces.push({ x: cx + side * Math.round(w * 0.45), y: top + Math.round(screenH * 0.42) })
  for (const { x, y } of sconces) {
    glow(room, x, y - 10, 30, 44, LAMP, 0.42)
    poly(room, [[x - 5, y - 6], [x + 6, y - 6], [x + 3, y + 3], [x - 2, y + 3]], GOLD)
    rect(room, x - 4, y - 7, 9, 2, hex('#fff0cc'))
    rect(room, x - 1, y + 3, 3, 4, mix(GOLD, INK, 0.4))
  }
  // Screen frame, stage and the exit sign
  rect(room, left - 4, top - 4, screenW + 8, screenH + 8, INK)
  rect(room, 0, stage, w, 2, hex('#4a2436'))
  rect(room, 0, stage + 2, w, h - stage, hex('#0f0814'))
  for (let x = (cx % 12) - 6; x < w; x += 12) rect(room, x, stage + 2, 1, 6, hex('#2a1422'))
  const exit = cx + Math.round(screenW / 2 + Math.min(30, (w - screenW) / 4))
  glow(room, exit + 7, low + 2, 22, 14, hex('#5fe0a0'), 0.4)
  rect(room, exit, low - 3, 15, 9, hex('#2f8f62'))
  poly(room, [[exit + 9, low - 1], [exit + 13, low + 1], [exit + 9, low + 4]], hex('#dfffe8'))
  rect(room, exit + 3, low + 1, 6, 1, hex('#dfffe8'))

  // ── Rows of seats, each one bigger than the one in front ──
  const rng = createRng(21)
  const rows: { y: number; scale: number; seats: number[]; people: Viewer[] }[] = []
  for (let y = stage + 24, scale = 0.62; y < h + 34; scale *= 1.24, y += 21 * scale) {
    const pitch = 31 * scale
    const offset = (rows.length % 2) * 0.5
    const seats: number[] = []
    const people: Viewer[] = []
    for (let i = -Math.ceil(w / pitch / 2) - 1; i <= Math.ceil(w / pitch / 2) + 1; i++) {
      const x = cx + (i + offset) * pitch
      seats.push(x)
      // Nobody right in the middle of the last rows, so the film is clear
      const taken = rng() < 0.46 && !(scale > 1 && Math.abs(x - cx) < 26)
      if (taken) people.push({ x, y, size: scale, hair: Math.floor(rng() * 5), phase: rng() * 60 })
    }
    rows.push({ y, scale, seats, people })
  }

  const paintViewer = (out: Pixels, { x, y, size, hair, phase }: Viewer, light: Color, t: number) => {
    const time = t + phase
    // Some lean towards the person next to them for a while
    const lean = Math.round(Math.sin(time * 0.16) * 2.4 * size)
    const hy = Math.round(y - 29 * size + (Math.sin(time * 0.4) > 0.9 ? 1 : 0))
    const hx = Math.round(x + lean)
    const body = mix(hex('#120a18'), light, 0.05)
    const rim = mix(body, light, 0.5)
    const shoulders = (dy: number, color: Color) =>
      poly(out, [[x - 13 * size, y], [x - 12 * size, y - 15 * size + dy], [x - 6 * size + lean * 0.5, y - 20 * size + dy], [x + 6 * size + lean * 0.5, y - 20 * size + dy], [x + 12 * size, y - 15 * size + dy], [x + 13 * size, y]], color)
    shoulders(-1, rim)
    shoulders(0, body)
    rect(out, hx - 2 * size, hy + 5 * size, 5 * size, 6 * size, body)
    const shape = (grow: number, color: Color) => {
      const s = size
      const r = (units: number) => Math.round(units * s)
      ellipse(out, hx, hy - grow, r(6.4), r(7.4), color)
      if (hair === 1) ellipse(out, hx, hy - r(9) - grow, r(3.6), r(3.6), color)
      if (hair === 2) for (const [dx, dy, size_] of [[-6, -2, 4.6], [6, -2, 4.6], [0, -5, 6], [-5, 4, 4], [5, 4, 4]] as const) ellipse(out, hx + dx * s, hy + r(dy) - grow, r(size_), r(size_), color)
      if (hair === 3) poly(out, [[hx - 8 * s, hy - 2 * s - grow], [hx + 8 * s, hy - 2 * s - grow], [hx + 9 * s, hy + 13 * s], [hx - 9 * s, hy + 13 * s]], color)
      if (hair === 4) {
        ellipse(out, hx, hy - r(4) - grow, r(7.4), r(5), color)
        rect(out, hx - 9 * s, hy - 3 * s - grow, 18 * s, 2 * s, color)
      }
    }
    shape(1, rim)
    shape(0, body)
  }

  const paintRow = (out: Pixels, { y, scale, seats, people }: (typeof rows)[number], light: Color, t: number) => {
    for (const viewer of people) paintViewer(out, viewer, light, t)
    for (const x of seats) {
      const half = 14 * scale
      const back = 17 * scale
      // The top edge catches the film; the rest falls into the dark
      const color = mix(hex('#3a1422'), hex('#1a0a14'), clamp(scale - 0.6) * 0.7)
      ellipse(out, x, y - back + 4 * scale, half - 1, 4 * scale, mix(color, light, 0.34))
      ellipse(out, x, y - back + 4 * scale + 1, half - 1, 4 * scale, color)
      rect(out, x - half + 1, y - back + 5 * scale, half * 2 - 2, h, color)
      rect(out, x - half + 3 * scale, y - back + 7 * scale, half * 2 - 6 * scale, h, mix(color, INK, 0.3))
      for (const side of [-1, 1]) rect(out, x + side * half - 1, y - back + 3 * scale, Math.max(2, 2 * scale), h, INK)
    }
  }

  const dust = Array.from({ length: 34 }, () => ({ x: rng(), y: rng(), speed: 0.006 + rng() * 0.012, phase: rng() * 30 }))

  return {
    paint(out, t) {
      // Shots melt into each other
      const at = Math.floor(t / SHOT)
      const into = clamp((t % SHOT - (SHOT - BLEND)) / BLEND)
      const now = shots[at % shots.length]!
      now.paint(film, t)
      let light = now.light
      if (into > 0) {
        const after = shots[(at + 1) % shots.length]!
        after.paint(next, t)
        for (let i = 0; i < film.data.length; i++) film.data[i] = mix(film.data[i]!, next.data[i]!, into)
        light = mix(light, after.light, into)
      }
      const breath = 0.94 + noise(t * 0.5, 0, 8) * 0.12

      out.data.set(room.data)
      glow(out, cx, top + screenH / 2, screenW * 0.86, screenH * 1.15, light, 0.3 * breath)
      for (let y = 0; y < screenH; y++) {
        for (let x = 0; x < screenW; x++) {
          const tx = left + x
          if (tx < 0 || tx >= w) continue
          // Rounded corners
          if ((x < 2 || x > screenW - 3) && (y < 2 || y > screenH - 3) && (x === 0 || x === screenW - 1 || y === 0 || y === screenH - 1)) continue
          out.data[(top + y) * w + tx] = film.data[y * screenW + x]!
        }
      }
      // It spills over the edge of the stage
      for (let x = 0; x < w; x++) {
        const k = clamp(1 - Math.abs(x - cx) / (screenW * 0.66))
        for (let y = stage; y < stage + 9; y++) if (k * (1 - (y - stage) / 9) > dither(x, y)) tint(out, x, y, light, 0.36)
      }

      // The beam comes from the booth, over our heads
      for (let y = 0; y < top + screenH; y++) {
        const k = clamp(y / (top + screenH * 0.9))
        const half = 3 + k * screenW * 0.44
        for (let x = Math.round(cx - half); x <= cx + half; x++) {
          const ray = noise((x - cx) / half * 7, t * 0.12, 71)
          const level = (1 - k) * 0.55 * (0.5 + ray)
          if (level > dither(x, y)) tint(out, x, y, hex('#fff6e4'), 0.13 * (1 - k * 0.5))
        }
      }
      for (const mote of dust) {
        const k = (((mote.y + t * mote.speed) % 1) + 1) % 1
        const half = 3 + k * screenW * 0.4
        const x = cx + (mote.x * 2 - 1) * half + Math.sin(t * 0.3 + mote.phase) * 3
        tint(out, x, k * (top + screenH * 0.8), hex('#ffffff'), 0.5 * (1 - k))
      }

      for (const row of rows) paintRow(out, row, light, t)
    },
  }
}
