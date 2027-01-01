/** Escritorio: headphones on, notes open, the cat asleep on the windowsill. */
import {
  clamp,
  createClouds,
  createPixels,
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
  scroll,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { GREY, paintLights, paintSleepingCat, paintSteam, skyline, visibleLights } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const WALL = hex('#2c1c36')
const WALL_LOW = hex('#21142b')
const FRAME = hex('#543450')
const FRAME_DARK = hex('#3a2340')
const CURTAIN = hex('#6b3550')
const CURTAIN_DARK = hex('#4c2642')
const WOOD = hex('#8d5544')
const WOOD_EDGE = hex('#5c3538')
const LAMP = hex('#ffdf9c')

const HAIR = hex('#2e1a2e')
const HAIR_LIGHT = hex('#553049')
const SKIN = hex('#eeb592')
const SKIN_SHADE = hex('#c8836f')
const KNIT = hex('#c9604f')
const KNIT_LIGHT = hex('#e78363')
const KNIT_DARK = hex('#8f3f45')
const PHONES = hex('#f3e6cd')
const PHONES_DARK = hex('#c2a98f')
const CUSHION = hex('#6b4a5c')

const BOOKS = ['#c9604f', '#e0a75a', '#5f8f8a', '#7d6aa3', '#d9c7a8'].map(hex)

/** Seen in profile, looking down at the notebook. `y` is the top of the desk. */
const paintReader = (out: Pixels, x: number, y: number, t: number) => {
  const nod = Math.sin(t * 2.4) > 0.5 ? 1 : 0
  const breath = Math.sin(t * 1.1) > 0 ? 1 : 0
  const writing = noise(t * 0.3, 0, 9) > 0.34
  const pen = writing ? Math.round(Math.sin(t * 7) * 1.4) : 0
  const along = writing ? Math.floor((t * 1.6) % 9) : 3
  const head = y - 62 + nod

  // Long hair down the back, then the body
  ellipse(out, x - 13, y - 42, 11, 25, HAIR)
  poly(out, [[x - 25, y], [x - 24, y - 26], [x - 17, y - 38 - breath], [x - 5, y - 43 - breath], [x + 9, y - 42 - breath], [x + 18, y - 32], [x + 22, y]], KNIT)
  poly(out, [[x - 25, y], [x - 24, y - 26], [x - 18, y - 36 - breath], [x - 13, y - 28], [x - 12, y]], KNIT_DARK)
  ellipse(out, x - 15, y - 40, 7, 17, HAIR)
  rect(out, x - 2, y - 50, 9, 9, SKIN_SHADE)
  ellipse(out, x + 3, y - 42 - breath, 9, 3, KNIT_LIGHT)

  // Head
  ellipse(out, x - 4, head - 2, 17, 18, HAIR)
  ellipse(out, x + 5, head + 1, 11, 13, SKIN)
  ellipse(out, x + 8, head + 8, 7, 6, SKIN)
  rect(out, x + 15, head + 2, 3, 2, SKIN)
  rect(out, x + 15, head + 4, 2, 1, SKIN_SHADE)
  // Fringe and the lock in front of the ear
  poly(out, [[x - 10, head - 12], [x + 2, head - 19], [x + 13, head - 13], [x + 17, head - 4], [x + 12, head - 6], [x + 7, head - 5], [x + 2, head - 7], [x - 2, head + 2], [x - 2, head + 13], [x - 9, head + 15]], HAIR)
  line(out, x - 8, head - 16, x + 4, head - 18, 1, HAIR_LIGHT)
  line(out, x - 13, head - 12, x - 9, head - 15, 1, HAIR_LIGHT)
  line(out, x - 19, y - 48, x - 20, y - 32, 1, HAIR_LIGHT)
  // Eyes closed over the page, a little blush, a little smile
  line(out, x + 8, head + 2, x + 13, head + 2, 1, HAIR)
  rect(out, x + 13, head + 1, 1, 1, HAIR)
  line(out, x + 8, head - 2, x + 12, head - 3, 1, HAIR_LIGHT)
  rect(out, x + 8, head + 5, 4, 2, hex('#e5957f'))
  rect(out, x + 12, head + 9, 3, 1, hex('#a4524f'))
  rect(out, x + 11, head + 8, 1, 1, hex('#a4524f'))

  // Headphones from the side: the band goes from the ear over the top of the head
  for (let i = 0; i <= 19; i++) {
    const bx = Math.round(x - 3 - Math.sin((i / 19) * Math.PI * 0.55) * 3)
    rect(out, bx - 2, head - 2 - i, 5, 1, PHONES)
    rect(out, bx - 2, head - 2 - i, 1, 1, PHONES_DARK)
  }
  rect(out, x - 7, head - 22, 4, 1, PHONES)
  // The cushion sits against the head, so only its rim shows behind the shell
  ellipse(out, x - 1, head + 3, 6, 8, CUSHION)
  ellipse(out, x - 2, head + 3, 5, 7, PHONES_DARK)
  ellipse(out, x - 2, head + 2, 5, 6, PHONES)
  rect(out, x - 3, head - 5, 3, 5, PHONES_DARK)
  rect(out, x - 2, head - 5, 1, 4, PHONES)

  // Arms resting on the desk; only the pen moves
  line(out, x + 8, y - 30, x + 17, y - 8, 12, KNIT_DARK)
  line(out, x + 6, y - 31, x + 15, y - 8, 11, KNIT)
  line(out, x + 15, y - 5, x + 38, y - 1, 9, KNIT)
  line(out, x + 14, y - 8, x + 38, y - 4, 2, KNIT_LIGHT)
  const hx = x + 44 + along * 0.7
  ellipse(out, hx, y, 4, 3, SKIN)
  line(out, hx + 2, y + 2, hx + 8 + pen, y - 11, 2, hex('#f2c363'))
  rect(out, hx + 2, y + 3, 1, 1, HAIR)
}

export const createDesk: SceneFactory = (w, h) => {
  const desk = Math.round(h * 0.76)
  const x = Math.round(w * 0.5 - Math.min(w * 0.17, 66))
  const sill = desk - 26
  const win = { x: x - 40, y: Math.min(desk - 138, Math.round(h * 0.2)), w: 206 }
  const catX = x + 118
  const lampX = x + 82

  const sky = createPixels(w, h)
  gradient(sky, win.y, sill, ['#131539', '#242459', '#413674', '#6f4c87', '#a8688f'], 15)
  const moonX = x + 92
  const moonY = win.y + 26
  glow(sky, moonX, moonY, 40, 40, hex('#f3cfd0'), 0.34)
  disc(sky, moonX, moonY, 9, hex('#fbeede'))
  const city = createPixels(w, h)
  const lights = [
    ...skyline(city, { seed: 44, base: sill, min: 26, max: 52, color: hex('#473a75'), light: hex('#b78fa6') }),
    ...skyline(city, { seed: 9, base: sill, min: 8, max: 32, color: hex('#2b2355'), light: hex('#ffc987'), lit: 0.2 }),
  ]
  const blinking = visibleLights(city, lights)
  const clouds = createClouds(w, Math.max(30, Math.round((sill - win.y) * 0.5)), 29, 0.34, (_, density) =>
    hex(density > 0.05 ? '#8a5c8d' : '#64497f'),
  )
  const stars = createStars(w, sill - 50, 63, 0.9).filter((s) => s.y > win.y && Math.hypot(s.x - moonX, s.y - moonY) > 14)

  const room = createPixels(w, h)
  for (let y = 0; y < h; y++) {
    for (let px = 0; px < w; px++) room.data[y * w + px] = clamp(y / desk) * 0.9 > dither(px, y) ? WALL_LOW : WALL
  }
  // Shelf with books on the left wall
  const shelf = x - 124
  const shelfY = desk - 84
  rect(room, shelf, shelfY, 62, 3, WOOD_EDGE)
  rect(room, shelf, shelfY, 62, 1, WOOD)
  let bx = shelf + 4
  for (let i = 0; i < 9; i++) {
    const bw = 3 + ((i * 7) % 3)
    const bh = 13 + ((i * 5) % 8)
    rect(room, bx, shelfY - bh, bw, bh, mix(BOOKS[i % BOOKS.length]!, WALL, 0.42))
    bx += bw + (i === 5 ? 5 : 1)
  }
  rect(room, shelf + 4, desk - 62, 30, 38, mix(FRAME, WALL, 0.3))
  rect(room, shelf + 6, desk - 60, 26, 34, hex('#3b2f5e'))
  disc(room, shelf + 19, desk - 46, 6, hex('#b9735f'))
  rect(room, shelf + 6, desk - 40, 26, 14, hex('#2a2148'))

  // Warm light from the lamp on the wall, then the window cut out of it
  glow(room, lampX - 8, desk - 34, 130, 96, hex('#f2a566'), 0.3)
  rect(room, win.x - 5, win.y - 5, win.w + 10, sill - win.y + 10, FRAME)
  rect(room, win.x - 5, win.y - 5, win.w + 10, 1, mix(FRAME, LAMP, 0.25))
  rect(room, win.x, win.y, win.w, sill - win.y, 0)
  rect(room, win.x + 102, win.y, 4, sill - win.y, FRAME_DARK)
  rect(room, win.x, win.y + Math.round((sill - win.y) * 0.4), win.w, 3, FRAME_DARK)
  rect(room, win.x - 9, sill, win.w + 18, 5, FRAME)
  rect(room, win.x - 9, sill, win.w + 18, 1, mix(FRAME, LAMP, 0.4))
  // Curtains
  for (const [cx, lean] of [[win.x - 14, 1], [win.x + win.w - 8, -1]] as const) {
    for (let y = win.y - 9; y < sill + 10; y++) {
      const k = (y - win.y) / (sill - win.y)
      const inset = Math.round(Math.sin(clamp(k) * Math.PI) * 5) * lean
      for (let i = 0; i < 22; i++) {
        const fold = Math.sin(i * 1.15 + k * 0.6)
        rect(room, cx + i - inset, y, 1, 1, fold > 0.1 ? CURTAIN : CURTAIN_DARK)
      }
    }
  }
  rect(room, win.x - 20, win.y - 12, win.w + 40, 3, WOOD_EDGE)

  // Desk
  rect(room, 0, desk, w, 12, WOOD)
  rect(room, 0, desk, w, 1, mix(WOOD, LAMP, 0.35))
  glow(room, lampX - 22, desk + 5, 84, 14, LAMP, 0.6, desk, desk + 12)
  rect(room, 0, desk + 12, w, 3, WOOD_EDGE)
  gradient(room, desk + 15, h, ['#2a1729', '#1c0f20', '#140a19'], 7)
  // Notebook
  poly(room, [[x + 34, desk + 9], [x + 40, desk + 1], [x + 76, desk + 1], [x + 74, desk + 9]], hex('#f8ead2'))
  line(room, x + 55, desk + 1, x + 54, desk + 8, 1, hex('#cdb39c'))
  for (let i = 0; i < 3; i++) rect(room, x + 59 - i, desk + 3 + i * 2, 12, 1, hex('#cdb39c'))

  const front = createPixels(w, h)
  // Lamp, in front of the window
  ellipse(front, lampX + 12, desk + 3, 9, 2, hex('#33202f'))
  line(front, lampX + 12, desk + 1, lampX + 18, desk - 26, 2, hex('#33202f'))
  line(front, lampX + 18, desk - 26, lampX + 2, desk - 47, 2, hex('#33202f'))
  poly(front, [[lampX + 4, desk - 53], [lampX + 9, desk - 46], [lampX - 1, desk - 33], [lampX - 15, desk - 42]], hex('#c9604f'))
  poly(front, [[lampX + 4, desk - 53], [lampX + 6, desk - 50], [lampX - 12, desk - 39], [lampX - 15, desk - 42]], hex('#e78363'))
  line(front, lampX - 13, desk - 40, lampX - 2, desk - 33, 2, hex('#fff3cf'))
  // Mug and a pile of books
  rect(front, x - 48, desk - 7, 11, 11, hex('#5f8f8a'))
  rect(front, x - 48, desk - 7, 3, 11, hex('#82b0a6'))
  rect(front, x - 51, desk - 5, 3, 1, hex('#5f8f8a'))
  rect(front, x - 52, desk - 4, 1, 4, hex('#5f8f8a'))
  rect(front, x - 51, desk, 3, 1, hex('#5f8f8a'))
  const pile = x + 128
  for (const [i, [off, bw]] of ([[0, 40], [3, 34], [-2, 37]] as const).entries()) {
    rect(front, pile + off, desk - 2 - i * 5, bw, 5, BOOKS[(i + 1) % 5]!)
    rect(front, pile + off, desk - 2 - i * 5, 3, 5, mix(BOOKS[(i + 1) % 5]!, LAMP, 0.4))
    rect(front, pile + off, desk + 2 - i * 5, bw, 1, mix(BOOKS[(i + 1) % 5]!, HAIR, 0.45))
  }

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(sky.data)
      paintStars(out, stars, t, hex('#ffeede'))
      scroll(out, clouds, win.y + 8, t * 1.8)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#e6d8ff'), sill)
      overlay(out, city)
      paintLights(out, blinking, t)
      paintRain(out, t, Math.max(rain, storm), hex('#d3c4ee'), sill)
      overlay(out, room)
      paintSleepingCat(out, catX, sill, 1, t, GREY, -1)
      paintReader(out, x, desk, t)
      overlay(out, front)
      paintSteam(out, x - 45, desk - 9, t, hex('#f6e6e0'))
      glow(out, lampX - 12, desk - 30, 46, 40, LAMP, 0.28)
    },
  }
}
