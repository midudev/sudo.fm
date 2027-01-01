/** Diner: the only lit corner on the block, seen from across the street. */
import {
  bakeGlow,
  clamp,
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
  reflect,
  tint,
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintBack, paintPasserby, paintShadow } from './figures.ts'
import { paintBust, type Person } from './people.ts'
import { paintSteam, skyline } from './props.ts'
import { ellipse, line, poly } from './shapes.ts'

const INK = hex('#0a0f1a')
const GREEN = hex('#1f4a44')
const GREEN_LIGHT = hex('#3a786a')
const GREEN_DARK = hex('#122f30')
const LIGHT = hex('#f4f0a8')
const CHERRY = hex('#8f4632')
const CHERRY_LIGHT = hex('#c9764c')
const STEEL = hex('#b9c4b8')
const NEON = hex('#ff5f56')

const COUPLE: readonly Person[] = [
  { skin: hex('#eeb48c'), hair: hex('#a8432f'), top: hex('#c9403f'), style: 'long' },
  { skin: hex('#d99a6e'), hair: hex('#231a22'), top: hex('#3a4a72'), style: 'beard' },
]
const LONER: Person = { skin: hex('#d99a6e'), hair: hex('#4a3a3c'), top: hex('#4a5568'), style: 'beanie' }
const COOK: Person = { skin: hex('#e2a07a'), hair: hex('#6b5040'), top: hex('#f4f2e4'), style: 'beard' }

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
}

/** An old sedan, nose to the right. `y` is the road. */
const paintCar = (p: Pixels, x: number, y: number) => {
  const body = hex('#2f6a78')
  const dark = hex('#1a3e4c')
  const shine = hex('#9fd0c0')
  poly(p, [[x + 20, y - 22], [x + 29, y - 35], [x + 36, y - 37], [x + 58, y - 37], [x + 66, y - 33], [x + 74, y - 22]], body)
  poly(p, [[x + 25, y - 23], [x + 32, y - 33], [x + 45, y - 34], [x + 45, y - 23]], hex('#15262f'))
  poly(p, [[x + 49, y - 23], [x + 49, y - 34], [x + 58, y - 34], [x + 64, y - 31], [x + 69, y - 23]], hex('#15262f'))
  line(p, x + 29, y - 25, x + 35, y - 33, 1, hex('#8fa88a'))
  line(p, x + 52, y - 25, x + 55, y - 33, 1, hex('#8fa88a'))
  poly(p, [[x + 1, y - 18], [x + 5, y - 22], [x + 76, y - 22], [x + 94, y - 19], [x + 99, y - 14], [x + 99, y - 7], [x, y - 7]], body)
  rect(p, x + 2, y - 11, 96, 4, dark)
  rect(p, x + 5, y - 22, 72, 1, shine)
  rect(p, x + 2, y - 14, 95, 1, hex('#dfe6d2'))
  rect(p, x + 47, y - 21, 1, 12, dark)
  rect(p, x + 50, y - 18, 5, 1, hex('#dfe6d2'))
  // Lights and bumpers
  rect(p, x + 96, y - 18, 4, 5, hex('#f6f0c8'))
  rect(p, x - 1, y - 19, 3, 5, hex('#c9403f'))
  rect(p, x - 3, y - 9, 14, 3, STEEL)
  rect(p, x + 89, y - 9, 14, 3, STEEL)
  for (const dx of [19, 78]) {
    disc(p, x + dx, y - 6, 9, dark)
    disc(p, x + dx, y - 5, 7, hex('#0b0e16'))
    disc(p, x + dx, y - 5, 4, hex('#d9dccb'))
    disc(p, x + dx, y - 5, 2, hex('#7c857c'))
  }
}

export const createDiner: SceneFactory = (w, h) => {
  const street = Math.round(h * 0.74)
  const cx = Math.round(w / 2)
  const left = cx - Math.round(Math.min(148, w * 0.45))
  const right = cx + Math.round(Math.min(90, w * 0.43))
  const glassTop = street - 92
  const glassLow = street - 20
  const counter = street - 37

  // ── The block behind ──
  const back = createPixels(w, h)
  gradient(back, 0, street, ['#050a16', '#08131f', '#0e2230', '#173440'], 12)
  const roof = Math.round(Math.max(h * 0.07, street - 236))
  if (roof > 60) {
    // Tall screens see over the roof: the city far away and a water tower
    paintStars(back, createStars(w, roof, 27, 0.7), 0, hex('#dff0e6'))
    skyline(back, { seed: 52, base: roof, min: 14, max: 52, color: hex('#0c1a28'), light: hex('#c9b46a'), lit: 0.14 })
    const tower = cx + Math.round(w * 0.2)
    for (const dx of [-11, 0, 11]) line(back, tower + dx * 0.8, roof - 26, tower + dx, roof, 2, hex('#1a1218'))
    line(back, tower - 10, roof - 4, tower + 9, roof - 22, 1, hex('#1a1218'))
    line(back, tower + 10, roof - 4, tower - 9, roof - 22, 1, hex('#1a1218'))
    rect(back, tower - 14, roof - 54, 29, 29, hex('#3a2630'))
    for (let x = -14; x < 15; x += 4) rect(back, tower + x, roof - 54, 1, 29, hex('#271a24'))
    for (const dy of [48, 38, 29]) rect(back, tower - 14, roof - dy, 29, 1, hex('#1a1218'))
    poly(back, [[tower - 17, roof - 54], [tower, roof - 68], [tower + 18, roof - 54]], hex('#271a24'))
  }
  const bricks = ['#2c1b27', '#33202b', '#291925'].map(hex)
  rect(back, 0, roof, w, street - roof, hex('#1f131d'))
  for (let row = 0; roof + row * 4 < street - 52; row++) {
    for (let col = -1; col * 9 < w; col++) rect(back, col * 9 + (row % 2) * 4, roof + row * 4, 8, 3, bricks[Math.floor(noise(col * 2.3, row * 1.7, 4) * 2.99)]!)
  }
  rect(back, 0, roof - 5, w, 6, hex('#3f2a34'))
  rect(back, 0, roof - 5, w, 1, hex('#5a3f46'))
  for (let x = 2; x < w; x += 7) rect(back, x, roof + 1, 3, 3, hex('#3f2a34'))
  const lit = (i: number, row: number) => (i * 5 + row * 3) % 11 === 4
  for (let row = 0, y = roof + 20; y < street - 100; row++, y += 44) {
    for (let i = 0, x = (cx % 42) - 30; x < w; i++, x += 42) {
      rect(back, x - 2, y - 2, 22, 30, hex('#14101a'))
      const on = lit(i, row)
      rect(back, x, y, 18, 26, on ? hex('#b58a4a') : hex('#16222e'))
      // Blinds at different heights
      const blind = 7 + ((i * 7 + row * 5) % 12)
      for (let dy = 0; dy < blind; dy += 2) rect(back, x, y + dy, 18, 1, on ? hex('#e8c878') : hex('#33404a'))
      rect(back, x, y + 13, 18, 1, hex('#14101a'))
      if (on) {
        glow(back, x + 9, y + 14, 24, 24, hex('#d9a85a'), 0.22)
        rect(back, x + 12, y + 18, 3, 8, hex('#6b4a34'))
        disc(back, x + 13, y + 16, 2, hex('#6b4a34'))
      }
      rect(back, x - 4, y + 27, 26, 3, hex('#46303a'))
      rect(back, x - 3, y - 4, 24, 2, hex('#46303a'))
    }
  }
  // Closed shops on the ground floor
  rect(back, 0, street - 54, w, 54, GREEN_DARK)
  rect(back, 0, street - 54, w, 7, hex('#0d2425'))
  rect(back, 0, street - 54, w, 1, hex('#2a5550'))
  for (let x = (cx % 64) - 64; x < w; x += 64) {
    rect(back, x + 5, street - 42, 40, 32, hex('#0c1a20'))
    line(back, x + 9, street - 14, x + 27, street - 40, 1, hex('#1f3a40'))
    line(back, x + 14, street - 14, x + 32, street - 40, 1, hex('#1f3a40'))
    rect(back, x + 49, street - 44, 12, 44, hex('#0a171c'))
    rect(back, x + 4, street - 9, 42, 1, hex('#2a5550'))
  }

  // ── Inside ──
  const inside = createPixels(w, h)
  const tones = ['#9fae62', '#c4c872', '#dfdc88', '#f2eda6'].map(hex)
  for (let y = glassTop; y < glassLow; y++) {
    for (let x = left; x <= right; x++) {
      if (x < 0 || x >= w) continue
      const k = clamp(1.05 - Math.abs(x - cx + 20) / 190 - ((y - glassTop) / 92) * 0.5)
      inside.data[y * w + x] = tones[clamp(Math.floor(k * 3.6 + dither(x, y)), 0, 3)]!
    }
  }
  rect(inside, left, glassTop, right - left, 4, hex('#fbf8cf'))
  rect(inside, left, glassTop + 20, right - left, 1, hex('#8a9a58'))
  // Kitchen door with its round window
  const door = right - 36
  rect(inside, door, glassTop + 12, 24, glassLow - glassTop, hex('#b5683a'))
  rect(inside, door, glassTop + 12, 2, glassLow - glassTop, hex('#e09a5c'))
  disc(inside, door + 12, glassTop + 27, 6, hex('#7a3f28'))
  disc(inside, door + 12, glassTop + 27, 4, hex('#f8f2b4'))
  // Menu board and shelf with cups and pies
  const board = left + 20
  rect(inside, board, glassTop + 9, 50, 22, hex('#2b3a34'))
  rect(inside, board, glassTop + 9, 50, 1, STEEL)
  for (let i = 0; i < 4; i++) {
    rect(inside, board + 4, glassTop + 13 + i * 4, 12 + ((i * 5) % 9), 1, hex('#f2eda6'))
    rect(inside, board + 40, glassTop + 13 + i * 4, 6, 1, hex('#e8a06a'))
  }
  const shelf = glassTop + 27
  rect(inside, board + 58, shelf, 46, 2, hex('#7a8a52'))
  for (let i = 0; i < 6; i++) rect(inside, board + 60 + i * 7, shelf - 5, 5, 5, i % 3 === 1 ? hex('#c9605a') : hex('#fbf8e4'))
  // Coffee urns
  const urn = right - 60
  for (const dx of [0, 15]) {
    rect(inside, urn + dx, counter - 33, 12, 31, hex('#a8b4a8'))
    rect(inside, urn + dx + 1, counter - 33, 3, 31, hex('#eef4e4'))
    rect(inside, urn + dx + 9, counter - 33, 3, 31, hex('#77857c'))
    ellipse(inside, urn + dx + 6, counter - 34, 6, 2, hex('#dfe8d8'))
    rect(inside, urn + dx + 5, counter - 38, 2, 3, INK)
    rect(inside, urn + dx + 4, counter - 11, 4, 3, INK)
  }

  // ── Front of the diner ──
  const front = createPixels(w, h)
  rect(front, left - 2, glassLow, right - left + 5, street - glassLow, GREEN)
  rect(front, left - 3, glassLow, right - left + 7, 2, GREEN_LIGHT)
  rect(front, left - 2, glassLow + 6, right - left + 5, 2, STEEL)
  rect(front, left - 2, glassLow + 9, right - left + 5, 1, mix(STEEL, GREEN, 0.5))
  for (let x = left + 10; x < right; x += 22) rect(front, x, glassLow + 11, 1, 9, GREEN_DARK)
  rect(front, left - 2, street - 2, right - left + 5, 2, INK)
  // The glass turns the corner on the left: panes get narrower
  for (const dx of [0, 7, 18, 34]) rect(front, left + dx, glassTop, dx === 34 ? 2 : 1, glassLow - glassTop, GREEN_DARK)
  for (const at of [0.42, 0.72]) rect(front, left + 34 + (right - left - 34) * at, glassTop, 2, glassLow - glassTop, GREEN_DARK)
  rect(front, right - 1, glassTop, 3, glassLow - glassTop, GREEN)
  // Roof band
  rect(front, left - 7, glassTop - 15, right - left + 15, 15, GREEN)
  rect(front, left - 7, glassTop - 15, right - left + 15, 2, GREEN_LIGHT)
  rect(front, left - 7, glassTop - 4, right - left + 15, 1, STEEL)
  rect(front, left - 7, glassTop - 7, right - left + 15, 1, STEEL)
  rect(front, left - 4, glassTop - 1, right - left + 9, 2, hex('#fbf8cf'))
  rect(front, left - 2, glassTop - 19, right - left + 5, 4, GREEN_DARK)
  // Sign
  const signW = 84
  const signX = Math.round((left + right) / 2 - signW / 2)
  const signY = glassTop - 48
  for (const dx of [12, signW - 14]) rect(front, signX + dx, signY + 24, 2, 7, INK)
  rect(front, signX - 1, signY - 1, signW + 2, 27, hex('#0c1c20'))
  rect(front, signX, signY, signW, 25, hex('#17383a'))
  rect(front, signX + 2, signY + 2, signW - 4, 21, hex('#102a2e'))
  let pen = signX + 9
  const strokes: [number, number][] = []
  for (const letter of 'DINER') {
    LETTERS[letter]!.forEach((row, dy) => [...row].forEach((c, dx) => c === '#' && strokes.push([pen + dx * 2, signY + 6 + dy * 2])))
    pen += (LETTERS[letter]![0]!.length + 2) * 2
  }

  // ── Pavement, road, lamp, hydrant ──
  const curb = street + 9
  const ground = createPixels(w, h)
  for (let y = street; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y - street) / (h - street)
      ground.data[y * w + x] = y < curb ? (dither(x, y) > 0.5 ? hex('#25333a') : hex('#202c34')) : mix(hex('#151f29'), hex('#070b13'), Math.floor(k * 6 + dither(x, y)) / 6)
    }
  }
  for (let x = (cx % 30) - 30; x < w; x += 30) line(ground, x, street, x - 7, curb - 1, 1, hex('#17222a'))
  rect(ground, 0, curb - 1, w, 1, hex('#46565a'))
  rect(ground, 0, curb, w, 2, hex('#10171f'))

  const props = createPixels(w, h)
  const lamp = left - Math.round(Math.min(34, Math.max(8, left * 0.55)))
  rect(props, lamp - 1, street - 104, 3, 108, INK)
  rect(props, lamp - 3, street - 4, 7, 8, INK)
  line(props, lamp, street - 104, lamp + 11, street - 110, 2, INK)
  poly(props, [[lamp + 7, street - 110], [lamp + 18, street - 110], [lamp + 20, street - 105], [lamp + 5, street - 105]], INK)
  rect(props, lamp + 8, street - 105, 10, 2, hex('#dff0d0'))
  const hydrant = right + 11
  rect(props, hydrant - 3, street - 9, 7, 14, hex('#b5483c'))
  rect(props, hydrant - 3, street - 9, 2, 14, hex('#e88a68'))
  ellipse(props, hydrant, street - 10, 3, 2, hex('#b5483c'))
  rect(props, hydrant - 5, street - 5, 11, 3, hex('#8a3330'))
  rect(props, hydrant - 4, street + 4, 9, 2, hex('#6b2a2c'))
  const car = right + 24

  const spill = bakeGlow(w, h, cx - 24, street + 2, (right - left) * 0.72, 44, street)
  const air = bakeGlow(w, h, cx - 24, street - 56, (right - left) * 0.75, 92)
  const lampLight = bakeGlow(w, h, lamp + 13, street - 98, 42, 46, street - 104)

  const onGlass = (out: Pixels, x0: number, tall: number, amount: number) => {
    for (let k = 0; k < tall; k++) for (let n = 0; n < 5; n++) tint(out, x0 + k * 0.5 + n, glassLow - 4 - k, hex('#ffffff'), amount)
  }

  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(back.data)
      paintFlash(out, lightning(t, storm) * 0.2, hex('#dff0ff'), street)
      air(out, hex('#c9d890'), 0.2)
      overlay(out, inside)

      // Across the counter: the couple, and the cook with the coffee pot
      const pair = cx - 4
      COUPLE.forEach((who, i) => {
        const x = pair + i * 29
        paintBust(out, x, counter + 1, who, { nod: Math.sin(t * 0.5 + i * 2.2) > 0.78 ? 1 : 0 })
        line(out, x - 11, counter - 16, x - 9, counter - 3, 5, mix(who.top, INK, 0.3))
        line(out, x + 12, counter - 16, x + 8, counter - 3, 5, mix(who.top, INK, 0.1))
        ellipse(out, x - 7, counter - 2, 2, 1, who.skin)
        ellipse(out, x + 6, counter - 2, 2, 1, who.skin)
      })
      const pour = clamp(Math.min((t % 15) - 9, 14 - (t % 15)) * 0.9)
      const cook = cx - 37
      paintBust(out, cook, counter - 1, COOK, { nod: pour > 0.5 ? 1 : 0 })
      const head = counter - 37 + (pour > 0.5 ? 1 : 0)
      poly(out, [[cook - 7, head - 6], [cook + 8, head - 6], [cook + 10, head - 11], [cook - 9, head - 11]], hex('#fffef0'))
      rect(out, cook - 7, head - 6, 15, 1, hex('#c9ccaa'))
      rect(out, cook - 5, counter - 16, 11, 16, hex('#e4e6cf'))
      const potX = cook - 17 - Math.round(pour * 6)
      const potY = counter - 13 - Math.round(pour * 3)
      line(out, cook - 11, counter - 18, cook - 14 - pour * 4, counter - 11 - pour * 3, 5, hex('#dcdcc4'))
      line(out, cook + 12, counter - 17, cook + 12, counter - 4, 5, hex('#dcdcc4'))
      ellipse(out, cook - 14 - pour * 4, counter - 9 - pour * 3, 2, 2, COOK.skin)
      rect(out, potX - 4, potY, 7, 7, hex('#3a2420'))
      rect(out, potX - 4, potY, 7, 2, hex('#dfe8d8'))
      rect(out, potX - 6, potY + 1, 2, 1, hex('#dfe8d8'))
      if (pour > 0.9) rect(out, potX - 6, potY + 2, 1, counter - 5 - potY, hex('#5a3424'))

      // Counter, cups, napkins and a pie under glass
      rect(out, left + 1, counter, right - left - 2, 3, CHERRY_LIGHT)
      rect(out, left + 1, counter, right - left - 2, 1, hex('#f0b07a'))
      rect(out, left + 1, counter + 3, right - left - 2, glassLow - counter, CHERRY)
      for (let x = left + 9; x < right; x += 13) rect(out, x, counter + 3, 1, glassLow - counter, hex('#6b3228'))
      const cups = [pair + 15, pair + 42, potX - 9 + Math.round(pour * 6)]
      for (const [i, x] of cups.entries()) {
        rect(out, x, counter - 4, 5, 4, hex('#fbf8e4'))
        rect(out, x + 5, counter - 3, 1, 2, hex('#fbf8e4'))
        paintSteam(out, x, counter - 6, t + i * 1.7, hex('#ffffff'), 9)
      }
      const pie = pair + 55
      ellipse(out, pie, counter - 2, 6, 1, hex('#d98a4a'))
      for (let a = 0; a <= 12; a++) tint(out, pie + Math.cos(Math.PI + (a * Math.PI) / 12) * 8, counter - 1 + Math.sin(Math.PI + (a * Math.PI) / 12) * 9, hex('#ffffff'), 0.7)
      for (const x of [pair - 20, left + 22]) {
        rect(out, x, counter - 6, 4, 6, STEEL)
        rect(out, x + 5, counter - 5, 2, 5, hex('#c9403f'))
      }

      // The regular, with their back to the street
      const loner = Math.min(left + 52, cook - 40)
      for (const x of [loner + 30, right - 24, right - 46]) {
        rect(out, x - 7, glassLow - 7, 15, 3, hex('#c9403f'))
        rect(out, x - 7, glassLow - 7, 15, 1, hex('#f09a86'))
        rect(out, x - 1, glassLow - 4, 3, 5, STEEL)
      }
      paintBack(out, loner, glassLow - 4, LONER, { nod: Math.sin(t * 0.35) > 0.55 ? 1 : 0, rim: LIGHT })
      line(out, loner + 12, glassLow - 24, loner + 15, counter + 1, 5, mix(LONER.top, LIGHT, 0.15))

      onGlass(out, left + 62, 50, 0.1)
      onGlass(out, left + 72, 50, 0.07)
      onGlass(out, right - 74, 44, 0.09)
      overlay(out, front)

      // Neon: now and then it thinks about it
      const hum = t % 23 > 22.4 ? 0.55 : 1
      glow(out, signX + signW / 2, signY + 12, 74, 36, NEON, 0.34 * hum)
      for (const [x, y] of strokes) {
        rect(out, x, y, 2, 2, mix(hex('#4a1f24'), NEON, hum))
        rect(out, x, y, 1, 1, mix(hex('#4a1f24'), hex('#ffd9cc'), hum))
      }
      for (let i = 0; i < 14; i++) {
        const on = (i + Math.floor(t * 1.5)) % 3 !== 0
        rect(out, signX + 3 + i * 6, signY - 3, 2, 2, on ? hex('#ffe08a') : hex('#8a6a3a'))
      }

      overlay(out, ground)
      paintShadow(out, hydrant, street + 6, 7, 0.4)
      overlay(out, props)
      lampLight(out, hex('#d8f0c8'), 0.3)
      if (car < w) {
        paintShadow(out, car + 50, street + 6, 52, 0.5)
        paintCar(out, car, street + 6)
        glow(out, car, street - 22, 40, 22, hex('#e8e89a'), 0.16)
      }

      // Somebody walks past with the collar up
      const span = w + 460
      const at = (((t * 8 + 150) % span) + span) % span - 30
      const walker = Math.round(at)
      if (walker < w + 20) {
        paintShadow(out, walker, street + 7, 8, 0.4)
        paintPasserby(out, walker, street + 7, 66, hex('#16202e'), 1, t)
        rect(out, walker - 7, street - 59, 15, 2, hex('#16202e'))
        rect(out, walker - 3, street - 63, 8, 4, hex('#16202e'))
        if (weather > 0) {
          const ux = walker + 2
          poly(out, [[ux - 17, street - 64], [ux - 10, street - 73], [ux, street - 76], [ux + 11, street - 73], [ux + 18, street - 64]], hex('#27384a'))
          rect(out, ux, street - 64, 1, 26, INK)
        }
      }

      spill(out, LIGHT, 0.34)
      reflect(out, curb + 2, t, hex('#060a12'), { near: weather > 0 ? 0.34 : 0.62, far: weather > 0 ? 0.95 : 0.99, sway: 1 })
      for (let y = curb + 4; y < h; y += 2) {
        for (let x = 0; x < w; x++) if (noise(x / 30, y / 3, 63) > 0.7) tint(out, x, y, hex('#d8e0a0'), 0.1 * (1 - (y - street) / (h - street)))
      }
      // Steam from the manhole
      const hole = cx + Math.round(Math.min(112, w * 0.3))
      const holeY = curb + Math.round((h - curb) * 0.34)
      ellipse(out, hole, holeY, 12, 2, hex('#05080e'))
      for (let x = -9; x <= 9; x += 3) rect(out, hole + x, holeY, 1, 1, hex('#33444a'))
      for (let i = 0; i < 6; i++) {
        const age = (t * 0.1 + i / 6) % 1
        const sx = hole + Math.sin(age * 4 + i * 2) * 3 + age * 9
        const sy = holeY - 2 - age * 34
        const r = 2 + age * 6
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d = Math.hypot(dx, dy) / r
            if (d < 1 && (1 - d) * (1 - age) > dither(sx + dx, sy + dy)) tint(out, sx + dx, sy + dy, hex('#cfdccb'), 0.16)
          }
        }
      }
      paintRain(out, t, weather, hex('#d6e6dc'))
    },
  }
}
