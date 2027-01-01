/** Café: a corner coffee shop reflected on a wet street. */
import {
  createPixels,
  disc,
  glow,
  gradient,
  hex,
  lightning,
  overlay,
  paintFlash,
  paintRain,
  rect,
  reflect,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'

const WALL = hex('#1a1f38')
const WALL_SIDE = hex('#141830')
const TRIM = hex('#2a3152')
const PANE = hex('#10142a')
const FRAME = hex('#0e1122')
const SHADOW = hex('#4a2a2c')
const SHELF = hex('#b06a3c')
const STREET = hex('#100c1e')

const upperWindow = (p: Pixels, x: number, y: number, lit = false) => {
  rect(p, x - 1, y - 1, 14, 22, TRIM)
  rect(p, x, y, 12, 20, lit ? hex('#8f6a52') : PANE)
  rect(p, x + 5, y, 1, 20, TRIM)
  rect(p, x, y + 7, 12, 1, TRIM)
  rect(p, x - 2, y + 21, 16, 2, TRIM)
}

export const createCafe: SceneFactory = (w, h) => {
  const ground = Math.round(h * 0.7)
  const cx = Math.round(w * 0.5)

  const sky = createPixels(w, h)
  gradient(sky, 0, ground, ['#10162e', '#1b2445', '#2c385f', '#435079'], 12)

  const city = createPixels(w, h)
  // Neighbours first, then the café building in front
  const top = Math.round(h * 0.17)
  rect(city, 0, top + 26, w, ground, WALL_SIDE)
  rect(city, 0, top + 26, w, 1, TRIM)
  rect(city, Math.round(cx + 142), top - 12, w, ground, WALL_SIDE)
  rect(city, Math.round(cx + 142), top - 12, w, 1, TRIM)
  for (let y = top + 44; y < ground - 62; y += 38) {
    for (let x = cx - 126; x > -20; x -= 34) upperWindow(city, x, y)
    for (let x = cx + 114; x < w + 20; x += 34) upperWindow(city, x, y)
  }
  const bw = 184
  const bx = cx - bw / 2
  rect(city, bx, top, bw, ground - top, WALL)
  rect(city, bx - 3, top - 4, bw + 6, 4, WALL)
  rect(city, bx - 3, top - 4, bw + 6, 1, TRIM)
  rect(city, bx, ground - 66, bw, 2, TRIM)
  for (let y = ground - 98; y > top + 6; y -= 36) {
    for (let i = 0; i < 4; i++) upperWindow(city, bx + 20 + i * 44, y, y === ground - 98 && i === 2)
  }

  // Shopfront
  const sx = cx - 70
  const sy = ground - 52
  rect(city, sx - 4, sy - 2, 148, 54, FRAME)
  rect(city, sx, sy + 4, 102, 40, hex('#f6bd6c'))
  rect(city, sx, sy + 30, 102, 14, hex('#dd9350'))
  glow(city, sx + 26, sy + 10, 26, 22, hex('#fff0c4'), 0.9, sy + 4, sy + 44)
  glow(city, sx + 76, sy + 10, 26, 22, hex('#fff0c4'), 0.9, sy + 4, sy + 44)
  // Back shelf with jars
  rect(city, sx + 36, sy + 21, 30, 1, SHELF)
  for (const [jx, jh] of [[38, 4], [42, 3], [46, 5], [51, 3], [55, 4], [60, 5]] as const) {
    rect(city, sx + jx, sy + 21 - jh, 3, jh, SHELF)
  }
  // Counter and barista
  rect(city, sx + 34, sy + 32, 34, 12, hex('#a85f38'))
  rect(city, sx + 33, sy + 31, 36, 1, SHADOW)
  disc(city, sx + 51, sy + 21, 2, SHADOW)
  rect(city, sx + 48, sy + 24, 7, 7, SHADOW)
  // Someone by the window with a cup
  rect(city, sx + 79, sy + 33, 17, 1, SHADOW)
  rect(city, sx + 87, sy + 34, 1, 10, SHADOW)
  rect(city, sx + 82, sy + 30, 3, 3, hex('#fff0d8'))
  disc(city, sx + 93, sy + 21, 2, SHADOW)
  rect(city, sx + 90, sy + 24, 7, 10, SHADOW)
  rect(city, sx + 86, sy + 27, 5, 2, SHADOW)
  rect(city, sx + 91, sy + 34, 2, 10, SHADOW)
  rect(city, sx + 96, sy + 34, 2, 10, SHADOW)
  // Pendant lamps
  for (const lamp of [26, 76]) {
    rect(city, sx + lamp, sy + 4, 1, 4, SHADOW)
    rect(city, sx + lamp - 2, sy + 8, 5, 2, SHADOW)
    rect(city, sx + lamp - 1, sy + 10, 3, 1, hex('#fffbe6'))
  }
  rect(city, sx + 34, sy + 4, 1, 40, FRAME)
  rect(city, sx + 68, sy + 4, 1, 40, FRAME)
  rect(city, sx - 2, sy + 44, 106, 2, TRIM)
  // Door
  rect(city, sx + 110, sy + 4, 24, 48, hex('#2a2433'))
  rect(city, sx + 113, sy + 8, 18, 30, hex('#eeb063'))
  rect(city, sx + 113, sy + 24, 18, 14, hex('#d98f4f'))
  rect(city, sx + 129, sy + 30, 1, 5, hex('#ffe3ab'))
  // Awning
  for (let x = 0; x < 148; x++) {
    const stripe = Math.floor(x / 8) % 2 === 0
    const edge = x % 8 === 0 || x % 8 === 7 ? 0 : 1
    rect(city, sx - 4 + x, sy - 8, 1, 11 + edge, hex(stripe ? '#a04a48' : '#d9c3a2'))
    rect(city, sx - 4 + x, sy - 8, 1, 2, hex(stripe ? '#7c3a3f' : '#a8947f'))
  }
  // Light spilling on the wall
  glow(city, cx, sy + 22, 120, 52, hex('#e59a55'), 0.14, 0, ground)
  rect(city, 0, ground, w, 3, TRIM)
  rect(city, 0, ground + 3, w, 1, FRAME)

  // Street lamp
  const lampX = Math.max(14, Math.round(cx - 128))
  rect(city, lampX, ground - 92, 2, 92, FRAME)
  rect(city, lampX - 1, ground - 8, 4, 8, FRAME)
  rect(city, lampX - 3, ground - 101, 8, 1, FRAME)
  rect(city, lampX - 2, ground - 100, 6, 7, hex('#ffe2a3'))
  rect(city, lampX - 1, ground - 103, 4, 2, FRAME)
  glow(city, lampX + 1, ground - 97, 34, 34, hex('#ffd089'), 0.34)

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintFlash(out, lightning(t, storm) * 0.24, hex('#c5d2ff'))
      overlay(out, city)
      reflect(out, ground + 4, t, STREET)
      paintRain(out, t, Math.max(rain, storm), hex('#b9c6ea'), h, 0.1)
    },
  }
}
