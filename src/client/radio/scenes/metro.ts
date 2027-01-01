/** Metro: the last train home, half the carriage asleep. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  dither,
  glow,
  gradient,
  hex,
  lightning,
  mix,
  overlay,
  paintFlash,
  paintRain,
  rect,
  scroll,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBust, type Person } from './people.ts'
import { skyline } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const PANEL = hex('#3c4a63')
const PANEL_LIGHT = hex('#5b6d8a')
const PANEL_DARK = hex('#232d42')
const STEEL = hex('#a9b6c9')
const INK = hex('#151a28')
const SEAT = hex('#2f7f7a')
const SEAT_LIGHT = hex('#4fa79c')
const SEAT_DARK = hex('#1d5456')
const LIGHT = hex('#ffe9c4')

const SLEEPER: Person = { skin: hex('#eeb48c'), hair: hex('#3a2230'), top: hex('#c9584c'), style: 'long', headphones: true }
const STUDENT: Person = { skin: hex('#c98a62'), hair: hex('#23161c'), top: hex('#d9a441'), style: 'beanie' }
const READER: Person = { skin: hex('#f0c09a'), hair: hex('#b9b3bd'), top: hex('#6a5a94'), style: 'bun', glasses: true }

/** Thighs towards us, then down to the shoes. `seat` is where they sit. */
const paintLegs = (out: Pixels, x: number, seat: number, floor: number, color: Color, shoes: Color) => {
  const shade = mix(color, INK, 0.35)
  for (const side of [-1, 1]) {
    const lx = x + side * 6
    rect(out, lx - 5, seat - 4, 10, 9, color)
    rect(out, lx - 5, seat - 4, 10, 1, mix(color, LIGHT, 0.25))
    rect(out, lx - 4, seat + 5, 8, floor - seat - 7, shade)
    rect(out, lx - 4, seat + 5, 2, floor - seat - 7, color)
    rect(out, lx - 5, floor - 3, 10, 4, shoes)
    rect(out, lx - 5, floor, 10, 1, hex('#e6e2dc'))
  }
  rect(out, x, seat - 3, 1, floor - seat, shade)
}

export const createMetro: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.79)
  const cx = Math.round(w / 2)
  const seat = floor - 20
  const glass = { top: floor - 108, bottom: floor - 54 }

  const sky = createPixels(w, h)
  gradient(sky, glass.top - 4, glass.bottom + 8, ['#141b3d', '#2b2a5e', '#5a3f7c', '#a05f8a', '#e0938a'], 15)
  // Two strips of city that loop
  const strip = (seed: number, min: number, max: number, color: string, light: string, lit: number) => {
    const layer = createPixels(Math.max(520, w + 80), glass.bottom - glass.top + 12)
    skyline(layer, { seed, base: layer.h, min, max, color: hex(color), light: hex(light), lit, darkBelow: layer.h - 2 })
    return layer
  }
  const far = strip(8, 12, 38, '#4a3a70', '#f0b08a', 0.16)
  const near = strip(31, 4, 26, '#211c46', '#ffd08a', 0.2)

  const car = createPixels(w, h)
  // Ceiling, with its strip lights
  for (let y = 0; y < glass.top; y++) {
    for (let x = 0; x < w; x++) car.data[y * w + x] = clamp(1.1 - y / glass.top) > dither(x, y) ? INK : PANEL_DARK
  }
  const rail = glass.top - 16
  for (const [up, level] of [[46, 1], [112, 0.5]] as const) {
    const y = rail - up
    rect(car, 0, y, w, 1, hex('#1b2336'))
    for (let x = (cx % 118) - 118 + 20; x < w; x += 118) {
      rect(car, x, y + 4, 78, 4, mix(INK, hex('#8f8a86'), level))
      rect(car, x + 1, y + 5, 76, 2, mix(INK, LIGHT, level))
      glow(car, x + 39, y + 6, 62, 22, LIGHT, 0.28 * level)
    }
  }
  // The map of the line
  const stops = Array.from({ length: 9 }, (_, i) => cx - 64 + i * 16)
  rect(car, cx - 76, rail - 24, 153, 15, PANEL_DARK)
  rect(car, cx - 75, rail - 23, 151, 13, INK)
  rect(car, cx - 64, rail - 17, 129, 1, hex('#4fa79c'))
  for (const x of stops) {
    rect(car, x - 1, rail - 18, 3, 3, hex('#dfe6f0'))
    rect(car, x - 3, rail - 21, 7, 1, hex('#55617a'))
  }
  rect(car, 0, glass.top - 12, w, floor - glass.top + 12, PANEL)
  for (let y = glass.top - 12; y < floor; y++) for (let x = 0; x < w; x++) if ((y - glass.top) / 120 > dither(x, y)) car.data[y * w + x] = PANEL_DARK
  rect(car, 0, glass.top - 13, w, 1, PANEL_LIGHT)

  // Windows and doors repeat along the carriage
  const bays = [-3, -2, -1, 0, 1, 2, 3]
  const rng = createRng(77)
  for (const bay of bays) {
    const x = cx + bay * 112
    const door = Math.abs(bay) === 2
    if (door) {
      rect(car, x - 42, glass.top - 10, 84, floor - glass.top + 10, INK)
      for (const side of [-1, 1]) {
        const from = side === -1 ? x - 40 : x + 1
        rect(car, from, glass.top - 8, 39, floor - glass.top + 6, PANEL_LIGHT)
        rect(car, from, glass.top - 8, 1, floor - glass.top + 6, STEEL)
        rect(car, from + 7, glass.top - 1, 25, glass.bottom - glass.top + 8, INK)
        rect(car, from + 8, glass.top, 23, glass.bottom - glass.top + 6, 0)
        rect(car, from + 4, floor - 40, 31, 1, PANEL)
      }
    } else {
      rect(car, x - 52, glass.top - 3, 104, glass.bottom - glass.top + 6, INK)
      rect(car, x - 50, glass.top - 1, 100, glass.bottom - glass.top + 2, STEEL)
      rect(car, x - 49, glass.top, 98, glass.bottom - glass.top, 0)
      rect(car, x - 1, glass.top, 2, glass.bottom - glass.top, INK)
      // Adverts over the window
      for (const [dx, color] of [[-44, '#d9705a'], [-9, '#4f8a9a'], [25, '#d9a441']] as const) {
        rect(car, x + dx, glass.top - 11, 20, 7, hex(color))
        rect(car, x + dx + 2, glass.top - 9, 6 + rng() * 8, 1, hex('#fff2dc'))
        rect(car, x + dx + 2, glass.top - 7, 4 + rng() * 6, 1, mix(hex(color), INK, 0.4))
      }
      // The long seat
      rect(car, x - 53, seat - 26, 106, 20, SEAT_DARK)
      for (let i = 0; i < 4; i++) {
        rect(car, x - 52 + i * 26, seat - 26, 25, 19, SEAT)
        rect(car, x - 52 + i * 26, seat - 26, 25, 2, SEAT_LIGHT)
        rect(car, x - 52 + i * 26, seat - 6, 25, 9, SEAT)
        rect(car, x - 52 + i * 26, seat - 6, 25, 2, SEAT_LIGHT)
      }
      rect(car, x - 53, seat + 3, 106, 3, SEAT_DARK)
      rect(car, x - 50, seat + 6, 100, floor - seat - 6, INK)
      for (let i = -44; i < 46; i += 6) rect(car, x + i, seat + 9, 3, 1, PANEL_DARK)
    }
  }
  // Floor: linoleum with a reflection of the lights
  const tones = ['#4a4658', '#353347', '#242436', '#171825', '#0f1019'].map(hex)
  for (let y = floor; y < h; y++) {
    for (let x = 0; x < w; x++) car.data[y * w + x] = tones[clamp(Math.floor(((y - floor) / (h - floor)) * 4.7 + dither(x, y)), 0, 4)]!
  }
  rect(car, 0, floor, w, 1, hex('#6a6478'))
  for (let x = (cx % 118) - 118 + 20; x < w; x += 118) glow(car, x + 39, floor + 9, 46, 7, LIGHT, 0.24, floor + 1)

  // Poles and the handrail, in front of everybody
  const bars = createPixels(w, h)
  rect(bars, 0, rail, w, 2, STEEL)
  rect(bars, 0, rail, w, 1, hex('#dfe6f0'))
  for (const bay of [-3, -2, -1, 0, 1, 2]) {
    const x = cx + bay * 112 + 56
    rect(bars, x - 1, 0, 3, floor + 2, STEEL)
    rect(bars, x - 1, 0, 1, floor + 2, hex('#e6ecf5'))
    rect(bars, x + 1, 0, 1, floor + 2, hex('#6d7a90'))
  }

  const ceilingLight = bakeGlow(w, h, cx, seat - 30, 170, 70)

  return {
    paint(out, t, { rain, storm }) {
      // The carriage rocks a little, and everything that hangs follows
      const rock = Math.sin(t * 1.7) * 0.6 + Math.sin(t * 0.63) * 0.7
      out.data.set(sky.data)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#e2dcff'), glass.bottom + 4)
      scroll(out, far, glass.top - 4, t * 7)
      scroll(out, near, glass.top - 4, t * 22)
      // Posts of the viaduct
      const post = (t * 46) % (w + 260)
      rect(out, w + 20 - post, glass.top, 5, glass.bottom - glass.top + 10, hex('#14122e'))
      paintRain(out, t, Math.max(rain, storm), hex('#d3cbee'), glass.bottom + 8, 0.9)
      overlay(out, car)
      // Reflections on the glass
      for (const bay of [-1, 0, 1]) {
        const x = cx + bay * 112
        for (let y = glass.top; y < glass.bottom; y++) {
          const dx = x - 30 + (y - glass.top) * -0.4
          for (let i = 0; i < 7; i++) if (dither(dx + i, y) > 0.55) tint(out, dx + i, y, LIGHT, 0.12)
        }
      }

      // Asleep with the headphones on
      const nap = Math.round((Math.sin(t * 0.9) + 1) * 0.6)
      const sx = cx - 27
      paintBust(out, sx, seat, SLEEPER, { nod: 2 + nap, eyes: 'closed' })
      paintLegs(out, sx, seat, floor, hex('#3f4f7a'), hex('#d9d2c8'))
      rect(out, sx - 9, seat - 15, 19, 14, hex('#5f8a6a'))
      rect(out, sx - 9, seat - 15, 19, 3, hex('#86b08a'))
      rect(out, sx - 5, seat - 9, 11, 6, hex('#4a6e56'))
      rect(out, sx - 10, seat - 12, 4, 7, mix(SLEEPER.top, INK, 0.15))
      rect(out, sx + 7, seat - 12, 4, 7, mix(SLEEPER.top, INK, 0.15))

      // Looking at the phone
      const px = cx + 27
      const scrolling = Math.sin(t * 0.8) > 0.4 ? 1 : 0
      paintBust(out, px, seat, STUDENT, { nod: 2, eyes: t % 4.7 < 0.16 ? 'closed' : 'down', screen: true })
      paintLegs(out, px, seat, floor, hex('#4a3a44'), hex('#c9584c'))
      line(out, px - 11, seat - 15, px - 3, seat - 8, 4, mix(STUDENT.top, INK, 0.2))
      line(out, px + 12, seat - 15, px + 4, seat - 8, 4, mix(STUDENT.top, INK, 0.2))
      rect(out, px - 3, seat - 14, 7, 10, INK)
      rect(out, px - 2, seat - 15, 5, 1, hex('#a9d8f2'))
      rect(out, px - 4, seat - 9 + scrolling, 2, 3, STUDENT.skin)
      rect(out, px + 4, seat - 9, 2, 3, STUDENT.skin)

      // Two more seats, for wide screens: somebody with a book
      const bx = cx + 139
      const page = t % 17 < 0.5
      paintBust(out, bx, seat, READER, { nod: 1, eyes: 'down' })
      paintLegs(out, bx, seat, floor, hex('#5a4a5a'), hex('#3a2a30'))
      poly(out, [[bx - 11, seat - 14], [bx, seat - 12], [bx, seat - 2], [bx - 11, seat - 4]], hex('#b5534a'))
      poly(out, [[bx + 12, seat - 14], [bx + 1, seat - 12], [bx + 1, seat - 2], [bx + 12, seat - 4]], hex('#9a4440'))
      rect(out, bx - 10, seat - 15, 10, 1, hex('#fff2dc'))
      rect(out, bx + 1, seat - 15, 11, 1, hex('#fff2dc'))
      if (page) line(out, bx, seat - 13, bx + 3, seat - 20, 1, hex('#fff2dc'))
      rect(out, bx - 12, seat - 9, 3, 4, READER.skin)
      rect(out, bx + 11, seat - 9, 3, 4, READER.skin)
      // An umbrella left behind
      const ux = cx - 128
      line(out, ux, seat - 15, ux + 8, floor - 2, 1, hex('#8a90a8'))
      poly(out, [[ux, seat - 13], [ux + 3, seat - 14], [ux + 10, floor - 7], [ux + 8, floor - 6], [ux + 3, seat - 2]], hex('#b5534a'))
      line(out, ux + 2, seat - 12, ux + 8, floor - 8, 1, hex('#dd7a66'))
      rect(out, ux - 1, seat - 20, 2, 6, hex('#c98a52'))
      rect(out, ux - 4, seat - 21, 4, 2, hex('#c98a52'))
      rect(out, ux - 5, seat - 20, 2, 3, hex('#c98a52'))

      ceilingLight(out, LIGHT, 0.1 + Math.sin(t * 0.6) * 0.008)
      overlay(out, bars)
      // One stop at a time, all the way home
      const stop = stops[Math.floor(t / 24) % stops.length]!
      if (t % 2 < 1.2) rect(out, stop - 2, rail - 19, 5, 5, hex('#ffb45a'))
      for (let x = (cx % 28) - 14; x < w; x += 28) {
        if (Math.abs(((x - cx - 56) % 112) + 112) % 112 < 8) continue
        const swing = rock * 1.6
        line(out, x, rail + 2, x + swing, rail + 9, 1, hex('#d9cbb0'))
        ellipse(out, x + swing, rail + 13, 4, 4, hex('#e8e2d6'))
        ellipse(out, x + swing, rail + 13, 2, 2, out.data[Math.min(out.h - 1, rail + 13) * w + clamp(Math.round(x + swing) + 7, 0, w - 1)]!)
      }
    },
  }
}
