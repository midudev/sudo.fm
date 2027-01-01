/** Estudio: a sleeping city and someone still awake, studying by the window. */
import {
  clamp,
  createClouds,
  createPixels,
  createStars,
  disc,
  glow,
  gradient,
  hex,
  lightning,
  noise,
  overlay,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  scroll,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintLights, skyline, visibleLights } from './props.ts'

const WALL = hex('#0c1126')
const WALL_EDGE = hex('#1d2749')
const PANE = hex('#121a38')
const PANE_TOP = hex('#18224a')
const SILL = hex('#1b2549')
const LIGHT = hex('#ffcf85')
const LIGHT_LOW = hex('#f0a658')
const INSIDE = hex('#3a2230')
const MUG = hex('#b5483f')
const NEIGHBOUR = hex('#a87a58')


const SIP_EVERY = 23
const SIP_SECONDS = 3.2

/** Types in bursts, nods along and takes a sip from time to time. */
const paintStudent = (out: Pixels, x: number, y: number, t: number) => {
  const cycle = t % SIP_EVERY
  const sip = cycle > SIP_EVERY - SIP_SECONDS ? (cycle - (SIP_EVERY - SIP_SECONDS)) / SIP_SECONDS : 0
  const drinking = sip > 0.16 && sip < 0.84
  const typing = sip === 0 && noise(t * 0.45, 0, 5) > 0.36
  const nod = sip === 0 && Math.sin(t * 2.6) > 0.55 ? 1 : 0

  disc(out, x + 15, y + 7 + nod, 2, INSIDE)
  rect(out, x + 12, y + 10, 6, 6, INSIDE)
  rect(out, x + 11, y + 12, 2, 8, INSIDE)
  if (drinking) {
    rect(out, x + 17, y + 11, 2, 2, INSIDE)
    rect(out, x + 19, y + 9, 1, 3, INSIDE)
    rect(out, x + 18, y + 7, 2, 3, MUG)
  } else {
    const key = typing ? Math.floor(t * 6) % 2 : 0
    rect(out, x + 17, y + 12, 4, 2, INSIDE)
    rect(out, x + 21, y + 12 + key, 2, 2, INSIDE)
    if (typing) rect(out, x + 23, y + 14 - key, 1, 1, INSIDE)
    // The cup waits next to the laptop, steaming
    rect(out, x + 30, y + 13, 2, 3, MUG)
    for (let i = 0; i < 2; i++) {
      const rise = (t * 0.5 + i * 0.5) % 1
      tint(out, x + 30 + i + Math.sin(rise * 5 + i), y + 12 - rise * 4, INSIDE, 0.28 * (1 - rise))
    }
  }
}

export const createStudy: SceneFactory = (w, h) => {
  const back = createPixels(w, h)
  gradient(back, 0, h, ['#090d22', '#101735', '#1b2550', '#2e3b6e', '#4d5a8c', '#4d5a8c'], 17)

  const moonX = Math.round(w * 0.24)
  const moonY = Math.round(h * 0.24)
  glow(back, moonX, moonY, 46, 46, hex('#a9b6e6'), 0.26)

  const front = createPixels(w, h)
  const farLight = hex('#5d6796')
  const nearLight = hex('#c79a6c')
  const darkBelow = h * 0.82
  const lights = [
    ...skyline(front, { seed: 5, base: h, min: h * 0.3, max: h * 0.46, color: hex('#222d58'), light: farLight, darkBelow }),
    ...skyline(front, { seed: 21, base: h, min: h * 0.18, max: h * 0.33, color: hex('#161f42'), light: nearLight, darkBelow }),
  ]

  // The building across the street
  const floor = 34
  const column = 28
  const columns = Math.max(4, Math.min(6, Math.round((w * 0.44) / column)))
  const bw = columns * column + 12
  const bx = Math.round(Math.min(w * 0.5, w - bw * 0.86))
  const windowY = Math.round(h * 0.44)
  const roofY = windowY - floor * Math.max(1, Math.round((h * 0.18) / floor)) - 16
  rect(front, bx, roofY, bw, h, WALL)
  rect(front, bx - 2, roofY - 3, bw + 4, 4, WALL)
  rect(front, bx - 2, roofY - 4, bw + 4, 1, WALL_EDGE)
  rect(front, bx, roofY + 1, 1, h, WALL_EDGE)
  // Rooftop stairwell and antenna
  rect(front, bx + bw - 46, roofY - 19, 26, 16, WALL)
  rect(front, bx + bw - 47, roofY - 20, 28, 1, WALL_EDGE)
  rect(front, bx + 22, roofY - 26, 1, 24, WALL)
  rect(front, bx + 18, roofY - 21, 9, 1, WALL)
  rect(front, bx + 20, roofY - 16, 5, 1, WALL)

  for (let y = roofY + 16; y < h; y += floor) {
    for (let c = 0; c < columns; c++) {
      const x = bx + 12 + c * column
      rect(front, x, y, 16, 20, PANE)
      rect(front, x, y, 16, 2, PANE_TOP)
      rect(front, x + 7, y, 1, 20, WALL)
      rect(front, x - 1, y + 20, 18, 1, SILL)
    }
  }

  // The window that is still awake
  const lx = bx + 12 + column
  const ly = windowY
  glow(front, lx + 22, ly + 10, 74, 58, hex('#f0a658'), 0.34)
  rect(front, lx - 1, ly - 1, 46, 22, WALL)
  rect(front, lx, ly, 44, 20, LIGHT)
  rect(front, lx, ly + 12, 44, 8, LIGHT_LOW)
  glow(front, lx + 29, ly + 8, 16, 12, hex('#fff3cf'), 0.9, ly, ly + 20)
  // Desk, lamp and laptop
  rect(front, lx + 8, ly + 16, 32, 1, INSIDE)
  rect(front, lx + 10, ly + 17, 1, 3, INSIDE)
  rect(front, lx + 37, ly + 17, 1, 3, INSIDE)
  rect(front, lx + 33, ly + 6, 1, 10, INSIDE)
  rect(front, lx + 27, ly + 5, 7, 1, INSIDE)
  rect(front, lx + 25, ly + 6, 5, 2, INSIDE)
  rect(front, lx + 22, ly + 15, 7, 1, INSIDE)
  rect(front, lx + 28, ly + 11, 1, 4, INSIDE)
  rect(front, lx, ly, 3, 20, hex('#c9763f'))
  rect(front, lx + 42, ly, 2, 20, hex('#c9763f'))
  rect(front, lx - 2, ly + 20, 48, 2, hex('#6b4a4a'))

  const blinking = visibleLights(front, lights)
  // Two neighbours who get up in the middle of the night
  const neighbours = [
    { x: bx + 12 + (columns - 1) * column, y: ly + floor, period: 47, phase: 30 },
    { x: bx + 12, y: ly - floor, period: 71, phase: 8 },
  ]

  const cloudTop = Math.round(h * 0.1)
  const cloudTones = [hex('#26325f'), hex('#33406f')] as const
  const clouds = createClouds(w, Math.round(h * 0.42), 83, 0.33, (_, density) => cloudTones[density > 0.05 ? 1 : 0])

  const stars = createStars(w, Math.round(h * 0.55), 3)
  const starColor = hex('#dfe5ff')

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, starColor)
      disc(out, moonX, moonY, 11, hex('#eceaf5'))
      // The crescent is the moon minus a disc of the sky behind it.
      for (let dy = -11; dy <= 11; dy++) {
        for (let dx = -11; dx <= 11; dx++) {
          if (Math.hypot(dx, dy) > 11.5 || Math.hypot(dx - 5, dy + 3) > 10.45) continue
          const i = (moonY + dy) * w + moonX + dx
          out.data[i] = back.data[i]!
        }
      }
      // A plane every minute or so
      const flight = (t + 40) % 58
      const planeX = w * 1.05 - flight * (w / 34)
      const planeY = Math.round(h * 0.13 + flight * 0.35)
      tint(out, planeX, planeY, starColor, 0.8)
      if (flight % 1.4 < 0.25) tint(out, planeX + 2, planeY, hex('#ff7a6b'), 0.9)
      scroll(out, clouds, cloudTop, t * 2.2)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#c5d2ff'))
      overlay(out, front)

      paintLights(out, blinking, t)
      for (const { x, y, period, phase } of neighbours) {
        const at = (t + phase) % period
        const on = clamp(Math.min(at, 13 - at) * 3)
        if (on <= 0) continue
        for (let dy = 0; dy < 20; dy++) {
          for (let dx = 0; dx < 16; dx++) if (dx !== 7) tint(out, x + dx, y + dy, NEIGHBOUR, on * (dy < 2 ? 0.6 : 0.85))
        }
      }
      paintStudent(out, lx, ly, t)

      const pulse = Math.sin(t * 0.8)
      if (pulse > 0) rect(out, bx + 22, roofY - 27, 1, 1, hex(pulse > 0.6 ? '#e06a5e' : '#8c4650'))
      paintRain(out, t, Math.max(rain, storm), hex('#aebce8'))
    },
  }
}
