/** Coworking: a café with big windows at golden hour, a shared table and everybody on their own thing. */
import {
  bakeGlow,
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
  scroll,
  tint,
  type Color,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintSteam, skyline } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const WALL = hex('#1f3b41')
const WALL_DARK = hex('#142a31')
const IRON = hex('#12191f')
const WOOD = hex('#a8683f')
const WOOD_LIGHT = hex('#d9975a')
const WOOD_DARK = hex('#5e3628')
const LAMP = hex('#ffcf87')
const SCREEN = hex('#a9d8f2')
const INK = hex('#241820')
const CUP = hex('#f3e6cf')
const LEAVES = ['#1f5a48', '#2f7a58', '#57a36c'].map(hex)

interface Person {
  skin: Color
  hair: Color
  top: Color
  trousers: Color
  shoes: Color
  style: 'bun' | 'headphones' | 'curly'
}

const PEOPLE: readonly Person[] = [
  { skin: hex('#eeb48c'), hair: hex('#5a2f2a'), top: hex('#d9a441'), trousers: hex('#4f6c9c'), shoes: hex('#f3e6cf'), style: 'bun' },
  { skin: hex('#d99a6e'), hair: hex('#2a1d24'), top: hex('#4f7f74'), trousers: hex('#b39a78'), shoes: hex('#d9604c'), style: 'headphones' },
  { skin: hex('#9a5f45'), hair: hex('#23161c'), top: hex('#d9604c'), trousers: hex('#4a4a72'), shoes: hex('#e8c27a'), style: 'curly' },
]

/** What shows under the table: a stool and a pair of legs, each in their own pose. `y` is the table. */
const paintLegs = (out: Pixels, x: number, y: number, { trousers, shoes, style }: Person, t: number) => {
  const back = mix(trousers, INK, 0.38)
  const ground = y + 27
  const shoe = (sx: number, sy: number) => {
    rect(out, sx - 2, sy - 3, 5, 1, shoes)
    rect(out, sx - 3, sy - 2, 7, 2, shoes)
    rect(out, sx - 3, sy, 7, 1, mix(shoes, INK, 0.55))
  }
  const leg = (from: number, to: number, color: Color, lift = 0) => {
    line(out, from, y + 8, to, ground - 5 - lift, 5, color)
    shoe(to, ground - 1 - lift)
  }

  for (let dx = -12; dx <= 12; dx++) for (let dy = -1; dy <= 1; dy++) if (Math.abs(dx) + Math.abs(dy) * 3 < 13) tint(out, x + dx, ground + dy, INK, 0.45)
  line(out, x - 8, y + 8, x - 10, ground - 3, 2, IRON)
  line(out, x + 8, y + 8, x + 10, ground - 3, 2, IRON)
  rect(out, x - 9, y + 19, 19, 1, IRON)
  rect(out, x - 9, y + 7, 19, 3, WOOD_DARK)
  rect(out, x - 6, y + 6, 13, 4, back)

  if (style === 'bun') {
    // Ankles crossed
    leg(x + 4, x - 3, back, 1)
    leg(x - 4, x + 3, trousers)
  } else if (style === 'headphones') {
    // One foot keeps the beat
    leg(x - 5, x - 5, mix(trousers, INK, 0.14))
    leg(x + 5, x + 5, trousers, Math.sin(t * 4.8) > 0.4 ? 1 : 0)
  } else {
    // One knee over the other, the foot in the air swings
    const swing = Math.sin(t * 1.3)
    leg(x - 2, x - 2, back)
    line(out, x - 4, y + 9, x + 6, y + 11, 5, trousers)
    line(out, x + 6, y + 11, x + 8 + swing, y + 19, 4, trousers)
    shoe(x + 9 + swing, y + 23)
  }
  // The table keeps the light off their knees
  for (let dy = 8; dy < 11; dy++) for (let dx = -10; dx <= 10; dx++) tint(out, x + dx, y + dy, INK, 0.14 * (11 - dy))
}

/** Somebody facing us behind a laptop. `y` is the table. */
const paintPerson = (out: Pixels, x: number, y: number, person: Person, t: number, seed: number) => {
  const { skin, hair, top, style } = person
  const time = t + seed * 7.3
  // Types in bursts, and now and then stops to have a sip
  const sip = clamp(Math.min((time % 26) - 20, 25.6 - (time % 26)) * 1.6)
  const typing = sip === 0 && Math.sin(time * 0.45) > -0.5
  const nod = style === 'headphones' ? (Math.sin(time * 2.4) > 0.5 ? 1 : 0) : Math.sin(time * 0.6) > 0.85 ? 1 : 0
  const hy = y - 36 + nod
  const shade = mix(top, INK, 0.35)

  paintLegs(out, x, y, person, time)
  if (style === 'bun') {
    disc(out, x + 1, hy - 11, 4, hair)
    ellipse(out, x, hy - 1, 8, 9, hair)
  }
  if (style === 'curly') for (const [dx, dy, r] of [[-6, -4, 5], [6, -4, 5], [0, -8, 6], [-8, 1, 4], [8, 1, 4], [-4, -9, 4], [5, -9, 4]] as const) disc(out, x + dx, hy + dy, r, hair)
  if (style === 'headphones') ellipse(out, x, hy - 2, 7, 8, hair)

  // Shoulders and neck
  rect(out, x - 2, hy + 6, 5, 6, mix(skin, INK, 0.25))
  poly(out, [[x - 13, y + 2], [x - 12, y - 19], [x - 7, y - 25], [x + 8, y - 25], [x + 13, y - 19], [x + 14, y + 2]], top)
  poly(out, [[x - 13, y + 2], [x - 12, y - 19], [x - 9, y - 22], [x - 8, y + 2]], shade)
  rect(out, x - 3, y - 25, 7, 2, shade)

  ellipse(out, x, hy, 6, 7, skin)
  // Hairline
  if (style === 'bun') poly(out, [[x - 7, hy - 1], [x - 6, hy - 7], [x, hy - 9], [x + 7, hy - 6], [x + 7, hy], [x + 4, hy - 4], [x - 1, hy - 5], [x - 5, hy - 3]], hair)
  if (style === 'curly') ellipse(out, x, hy - 7, 6, 2, hair)
  if (style === 'headphones') {
    poly(out, [[x - 7, hy - 1], [x - 6, hy - 7], [x, hy - 9], [x + 7, hy - 7], [x + 7, hy - 1], [x + 5, hy - 4], [x - 5, hy - 4]], hair)
    // Beard
    rect(out, x - 6, hy + 2, 2, 3, hair)
    rect(out, x + 5, hy + 2, 2, 3, hair)
    ellipse(out, x, hy + 6, 5, 2, hair)
    rect(out, x - 1, hy + 4, 3, 1, mix(skin, hex('#8a3f3a'), 0.5))
  } else {
    rect(out, x - 1, hy + 4, 3, 1, hex('#9a4a44'))
    tint(out, x - 4, hy + 2, hex('#e06a5a'), 0.4)
    tint(out, x + 4, hy + 2, hex('#e06a5a'), 0.4)
  }
  const blink = time % 5.3 < 0.16
  for (const dx of [-3, 2]) rect(out, x + dx, hy + (blink ? 1 : 0), 2, blink ? 1 : 2, INK)
  if (style === 'bun') {
    for (const dx of [-4, 1]) {
      rect(out, x + dx, hy - 1, 4, 1, hex('#8a4a3a'))
      rect(out, x + dx, hy + 2, 4, 1, hex('#8a4a3a'))
    }
  }
  if (style === 'headphones') {
    // From the front: the band over the top and a cup on each ear
    for (let a = 0; a <= 20; a++) {
      const r = Math.PI + (a / 20) * Math.PI
      rect(out, x + Math.cos(r) * 8 - 0.5, hy - 1 + Math.sin(r) * 10, 2, 2, CUP)
    }
    for (const side of [-1, 1]) {
      rect(out, x + side * 8 - 1, hy - 2, 3, 6, CUP)
      rect(out, x + side * 7, hy - 1, 1, 4, hex('#b9a58e'))
    }
  }
  // The screen lights the chin
  for (let dy = 5; dy < 8; dy++) for (let dx = -4; dx <= 4; dx++) tint(out, x + dx, hy + dy, SCREEN, 0.07 * (dy - 3))

  // Cup: on the table, or on its way up
  const mx = x + 19 - sip * 13
  const my = y - 6 - sip * (22 - nod)
  if (sip > 0) line(out, x + 11, y - 15, mx + 2, my + 4, 4, mix(top, INK, 0.15))
  rect(out, mx - 2, my, 6, 6, CUP)
  rect(out, mx - 2, my, 2, 6, hex('#fff8e8'))
  rect(out, mx + 4, my + 1, 1, 3, CUP)
  if (sip === 0) paintSteam(out, mx - 1, my - 2, t + seed, hex('#fff2dc'), 9)

  // Laptop, lid towards us
  const press = typing && Math.sin(time * 11) > 0.3 ? 1 : 0
  rect(out, x - 14, y - 15, 27, 1, hex('#e6e9ee'))
  rect(out, x - 14, y - 14, 27, 14, hex('#aeb6c2'))
  rect(out, x - 14, y - 14, 1, 14, hex('#d3d9e1'))
  rect(out, x - 14, y - 2, 27, 2, hex('#7d8694'))
  rect(out, x - 2, y - 9, 3, 3, hex('#f4f8fb'))
  // Shoulders follow the hands
  if (press === 1) rect(out, x + 9, y - 21, 3, 1, mix(top, hex('#ffffff'), 0.2))
}

const paintLeafyPlant = (p: Pixels, x: number, base: number, size: number, seed: number) => {
  const rng = createRng(seed)
  for (let i = 0; i < 15; i++) {
    const a = -Math.PI * (0.08 + (i / 14) * 0.84)
    const reach = size * (0.62 + rng() * 0.45)
    const ex = x + Math.cos(a) * reach * 0.72
    const ey = base + Math.sin(a) * reach
    line(p, x, base, ex, ey, 1, LEAVES[0]!)
    const tone = LEAVES[Math.floor(rng() * 3)]!
    ellipse(p, ex, ey, size * 0.13, size * 0.085, tone)
    rect(p, ex - size * 0.08, ey, size * 0.16, 1, LEAVES[0]!)
  }
}

export const createCowork: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w * 0.5)
  const table = floor - 14
  const gap = Math.round(Math.min(62, w * 0.215))
  const middle = cx - Math.round(Math.min(58, w * 0.19))

  // ── Outside ──
  const win = { left: cx - 198, right: cx + 44, top: Math.round(Math.max(h * 0.12, floor - 190)), bottom: floor - 24 }
  const outside = createPixels(w, h)
  gradient(outside, 0, win.bottom, ['#6d6a9e', '#a87ba0', '#e09a8a', '#f7c084', '#ffe0a3'], 16)
  glow(outside, cx - 96, win.bottom - 46, 130, 80, hex('#fff3c4'), 0.6)
  disc(outside, cx - 96, win.bottom - 46, 11, hex('#fff8dc'))
  const clouds = createClouds(w, 50, 44, 0.34, (y) => mix(hex('#c98fa0'), hex('#ffdcae'), y / 50))
  const city = createPixels(w, h)
  skyline(city, { seed: 14, base: win.bottom, min: 34, max: 76, color: hex('#b57f8c'), light: hex('#ffd79a'), lit: 0.1, darkBelow: win.bottom - 30 })
  skyline(city, { seed: 27, base: win.bottom, min: 22, max: 50, color: hex('#8a5f7c'), light: hex('#ffcf87'), lit: 0.12, darkBelow: win.bottom - 26 })

  // ── Room ──
  const room = createPixels(w, h)
  for (let y = 0; y < floor; y++) {
    for (let x = 0; x < w; x++) room.data[y * w + x] = clamp(1.05 - y / floor) * 0.9 > dither(x, y) ? WALL_DARK : WALL
  }
  rect(room, win.left - 3, win.top - 3, win.right - win.left + 6, win.bottom - win.top + 6, IRON)
  rect(room, win.left, win.top, win.right - win.left, win.bottom - win.top, 0)
  for (let x = win.right - 48; x > win.left; x -= 48) rect(room, x - 1, win.top, 2, win.bottom - win.top, IRON)
  for (let y = win.top + 34; y < win.bottom - 60; y += 34) rect(room, win.left, y, win.right - win.left, 1, IRON)
  rect(room, win.left, win.bottom - 52, win.right - win.left, 2, IRON)
  rect(room, win.left - 5, win.bottom + 2, win.right - win.left + 10, 3, WOOD)
  rect(room, win.left - 5, win.bottom + 2, win.right - win.left + 10, 1, WOOD_LIGHT)
  // Air duct along the ceiling
  const duct = Math.max(6, win.top - 20)
  rect(room, 0, duct, w, 8, hex('#33525a'))
  rect(room, 0, duct, w, 1, hex('#5d8088'))
  rect(room, 0, duct + 7, w, 1, WALL_DARK)
  for (let x = cx % 44; x < w; x += 44) rect(room, x, duct - 1, 2, 10, hex('#4a6c74'))

  // ── Bar ──
  const bar = cx + 60
  const counter = floor - 32
  const board = counter - 106
  // Menu on a blackboard
  rect(room, bar + 6, board, 74, 32, WOOD)
  rect(room, bar + 8, board + 2, 70, 28, hex('#15201f'))
  const rng = createRng(3)
  rect(room, bar + 12, board + 5, 24, 2, hex('#f3d9a0'))
  for (let row = 0; row < 4; row++) {
    for (const col of [0, 34]) {
      if (col === 34 && row === 0) continue
      const y = board + 11 + row * 4.5
      rect(room, bar + 12 + col, y, 9 + rng() * 9, 1, hex('#b9c9c2'))
      rect(room, bar + 35 + col, y, 4, 1, hex('#e8a08a'))
    }
  }
  // Shelves
  for (const [i, y] of [counter - 46, counter - 26].entries()) {
    rect(room, bar + 2, y, w, 2, WOOD)
    rect(room, bar + 2, y + 2, w, 1, WOOD_DARK)
    for (let x = bar + 6, n = i * 3; x < w; n++) {
      const kind = n % 7
      if (kind < 3) {
        rect(room, x, y - 5, 6, 5, kind === 1 ? hex('#e2a08a') : CUP)
        rect(room, x + 6, y - 4, 1, 2, CUP)
        x += 10
      } else if (kind === 3) {
        rect(room, x, y - 12, 6, 12, hex('#8a5a3c'))
        rect(room, x, y - 8, 6, 4, CUP)
        x += 9
      } else if (kind === 4) {
        rect(room, x + 1, y - 5, 7, 5, hex('#c9705a'))
        for (let l = -2; l <= 2; l++) line(room, x + 4, y - 5, x + 4 + l * 3, y - 11 + Math.abs(l) * 2, 1, LEAVES[2]!)
        x += 14
      } else {
        rect(room, x, y - 9, 4, 9, kind === 5 ? hex('#5f9a8a') : hex('#d9a441'))
        rect(room, x + 1, y - 12, 2, 3, kind === 5 ? hex('#5f9a8a') : hex('#d9a441'))
        x += 7
      }
    }
  }

  // Floor: boards, and the last sun of the day coming in through the panes
  const boards = ['#6b4434', '#4f3029', '#362122', '#22161b', '#150f14'].map(hex)
  for (let y = floor; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = ((y - floor) / (h - floor)) * 4.6 + (noise(x / 40, Math.floor((y - floor) / 7), 9) - 0.5) * 0.7
      room.data[y * w + x] = boards[clamp(Math.floor(k + dither(x, y)), 0, 4)]!
    }
  }
  for (let y = floor; y < h; y++) {
    const k = (y - floor) / (h - floor)
    for (let pane = 0; pane < 5; pane++) {
      const from = win.left + 4 + pane * 48 + (y - floor) * 1.5
      for (let x = Math.round(from); x < from + 41; x++) if ((1 - k * 1.7) * 0.8 > dither(x, y)) tint(room, x, y, hex('#ffb870'), 0.42)
    }
  }
  paintLeafyPlant(room, win.left - 18, floor - 12, 62, 12)
  rect(room, win.left - 27, floor - 14, 19, 17, hex('#c9705a'))
  rect(room, win.left - 29, floor - 15, 23, 4, hex('#e08f74'))

  // In front of the barista
  const front = createPixels(w, h)
  rect(front, bar, counter + 4, w, floor + 6 - counter - 4, hex('#2f6660'))
  for (let x = bar; x < w; x += 6) rect(front, x, counter + 4, 1, floor + 6 - counter - 4, hex('#214b48'))
  rect(front, bar, floor + 3, w, 3, IRON)
  rect(front, bar - 3, counter, w, 2, WOOD_LIGHT)
  rect(front, bar - 3, counter + 2, w, 3, WOOD)
  // Espresso machine
  const mx = bar + 42
  rect(front, mx, counter - 19, 34, 5, hex('#dfe4e8'))
  rect(front, mx, counter - 19, 34, 1, hex('#ffffff'))
  rect(front, mx + 2, counter - 14, 30, 11, hex('#8d98a3'))
  rect(front, mx + 4, counter - 13, 26, 7, hex('#39434d'))
  rect(front, mx, counter - 3, 34, 3, hex('#c3cbd2'))
  for (const dx of [8, 21]) {
    rect(front, mx + dx, counter - 13, 5, 3, hex('#c3cbd2'))
    rect(front, mx + dx, counter - 7, 5, 4, CUP)
  }
  for (const dx of [4, 11, 18, 25]) rect(front, mx + dx, counter - 23, 5, 4, CUP)
  rect(front, mx + 29, counter - 17, 2, 2, hex('#ff7a5a'))
  // Cakes under glass, for wide screens
  rect(front, bar + 92, counter - 22, 46, 22, hex('#35575c'))
  rect(front, bar + 92, counter - 22, 46, 1, hex('#cfe6e6'))
  rect(front, bar + 92, counter - 11, 46, 1, hex('#cfe6e6'))
  for (const [dx, dy, color] of [[4, 12, '#e8b06a'], [16, 12, '#8a4a3c'], [29, 12, '#f0c9c0'], [6, 1, '#f3d9a0'], [18, 1, '#d9705a'], [31, 1, '#8a4a3c']] as const) {
    rect(front, bar + 92 + dx, counter - dy - 6, 9, 5, hex(color))
    rect(front, bar + 92 + dx, counter - dy - 6, 9, 1, hex('#fff2dc'))
  }

  // ── The shared table ──
  const tableLeft = middle - gap - 34
  const tableRight = middle + gap + 30
  const desk = createPixels(w, h)
  for (const x of [tableLeft + 8, tableRight - 12]) {
    line(desk, x, table + 6, x - 5, floor + 19, 2, IRON)
    line(desk, x + 4, table + 6, x + 9, floor + 19, 2, IRON)
  }
  rect(desk, tableLeft, table - 2, tableRight - tableLeft, 5, WOOD)
  rect(desk, tableLeft, table - 2, tableRight - tableLeft, 1, WOOD_LIGHT)
  rect(desk, tableLeft, table + 3, tableRight - tableLeft, 4, WOOD_DARK)
  for (let x = tableLeft; x < tableRight; x++) if (noise(x / 9, 0, 6) > 0.6) rect(desk, x, table, 1, 1, hex('#8a5233'))
  // Empty stools on our side
  const stools = createPixels(w, h)
  for (const x of [middle - Math.round(gap * 0.5), middle + Math.round(gap * 0.5)]) {
    ellipse(stools, x, table + 15, 9, 2, hex('#c98a52'))
    rect(stools, x - 9, table + 16, 19, 2, WOOD_DARK)
    line(stools, x - 6, table + 18, x - 9, floor + 27, 2, IRON)
    line(stools, x + 6, table + 18, x + 9, floor + 27, 2, IRON)
    rect(stools, x - 7, floor + 15, 15, 1, IRON)
  }

  // ── Lamps and hanging plants ──
  const hanging = createPixels(w, h)
  const lampY = table - 74
  const lamps = [middle - gap, middle, middle + gap].map((x) => ({ x, y: lampY }))
  for (const x of [bar + 24, bar + 68, bar + 112]) lamps.push({ x, y: counter - 62 })
  for (const { x, y } of lamps) {
    rect(hanging, x, 0, 1, y - 8, IRON)
    rect(hanging, x - 1, y - 10, 3, 3, hex('#d9a441'))
    poly(hanging, [[x - 3, y - 7], [x + 4, y - 7], [x + 10, y], [x - 9, y]], IRON)
    line(hanging, x - 3, y - 7, x - 8, y - 1, 1, hex('#46565e'))
    rect(hanging, x - 7, y, 15, 1, LAMP)
    rect(hanging, x - 3, y + 1, 7, 2, hex('#fff3cf'))
  }
  const lights = lamps.map(({ x, y }) => bakeGlow(w, h, x, y + 26, 30, 28, y))
  for (const [x, drop] of [[win.right + 8, 26], [win.left + 26, 20], [cx - Math.min(18, w * 0.05), 14]] as const) {
    const y = win.top + drop - 10
    line(hanging, x, 0, x - 5, y, 1, IRON)
    line(hanging, x, 0, x + 5, y, 1, IRON)
    rect(hanging, x - 6, y, 13, 7, hex('#d8cbb8'))
    rect(hanging, x - 6, y, 13, 1, hex('#f3e6cf'))
    for (let i = -3; i <= 3; i++) {
      const length = 9 + ((i * 7 + x) % 5 + 5) % 5 * 4
      for (let k = 0; k < length; k++) {
        const lx = x + i * 2.4 + Math.sin(k * 0.5 + i) * 1.1
        // Out over the rim, then down in front of the pot
        if (k < 2 || Math.abs(i) > 1 || k > 8) rect(hanging, lx - 1, y - 2 + k, k % 3 === 0 ? 3 : 2, 1, LEAVES[(k + i + 9) % 3]!)
      }
    }
  }

  const paintWalker = (out: Pixels, x: number, tall: number, color: Color, way: 1 | -1, t: number, umbrella: boolean) => {
    const base = win.bottom
    const step = Math.abs(Math.sin(t * 3.2 + tall)) > 0.5 ? 1 : 0
    const top = base - tall - step
    disc(out, x, top + 3, 3, color)
    poly(out, [[x - 4, top + 9], [x - 2, top + 7], [x + 3, top + 7], [x + 5, top + 9], [x + 5, base], [x - 5, base]], color)
    if (umbrella) {
      poly(out, [[x - 11, top], [x - 6, top - 5], [x, top - 7], [x + 7, top - 5], [x + 12, top]], hex('#b5534a'))
      rect(out, x + way, top, 1, 9, INK)
    } else rect(out, x - way * 7, top + 12, 3, 8, mix(color, INK, 0.3))
  }

  const paintBarista = (out: Pixels, t: number) => {
    const pour = Math.sin(t * 0.5)
    const x = bar + 24 + Math.round(clamp(pour * 2, -1, 1) * 3)
    const y = counter
    const skin = hex('#eeb48c')
    poly(out, [[x - 10, y], [x - 9, y - 15], [x - 5, y - 20], [x + 6, y - 20], [x + 10, y - 15], [x + 11, y]], hex('#efe6d6'))
    poly(out, [[x - 6, y], [x - 6, y - 12], [x - 3, y - 19], [x + 4, y - 19], [x + 7, y - 12], [x + 7, y]], hex('#3f4f6a'))
    rect(out, x - 1, y - 22, 3, 3, mix(skin, INK, 0.25))
    ellipse(out, x, y - 28, 5, 6, skin)
    poly(out, [[x - 6, y - 27], [x - 6, y - 33], [x - 1, y - 36], [x + 5, y - 35], [x + 7, y - 29], [x + 4, y - 31], [x - 3, y - 31]], hex('#a5532f'))
    rect(out, x - 2, y - 28, 1, 2, INK)
    rect(out, x + 3, y - 28, 1, 2, INK)
    rect(out, x, y - 25, 3, 1, hex('#9a4a44'))
    // Milk jug
    const jug = y - 8 - Math.round(Math.max(0, pour) * 4)
    line(out, x + 9, y - 15, x + 14, jug + 2, 4, hex('#efe6d6'))
    rect(out, x + 13, jug, 5, 5, hex('#dfe4e8'))
    rect(out, x + 13, jug, 1, 5, hex('#ffffff'))
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(outside.data)
      scroll(out, clouds, win.top + 6, t * 1.1)
      overlay(out, city)
      paintFlash(out, lightning(t, storm) * 0.3, hex('#fff4ea'), win.bottom)
      const span = win.right - win.left + 60
      for (const [speed, tall, color, offset] of [[5, 33, '#6b4463', 40], [-4, 36, '#5a3a58', 150], [6.5, 31, '#74506a', 215]] as const) {
        const at = (((t * speed + offset) % span) + span) % span
        paintWalker(out, Math.round(win.left - 30 + at), tall, hex(color), speed > 0 ? 1 : -1, t, weather > 0)
      }
      paintRain(out, t, weather, hex('#fff0e0'), win.bottom)
      overlay(out, room)

      paintBarista(out, t)
      overlay(out, front)
      paintSteam(out, mx + 12, counter - 9, t, hex('#ffffff'), 16)
      paintSteam(out, mx + 24, counter - 25, t + 2, hex('#ffffff'), 12)

      PEOPLE.forEach((person, i) => paintPerson(out, middle + (i - 1) * gap, table - 1, person, t, i))
      overlay(out, desk)
      overlay(out, stools)
      overlay(out, hanging)
      lights.forEach((light, i) => light(out, LAMP, 0.34 + Math.sin(t * 0.5 + i * 1.7) * 0.02))
    },
  }
}
