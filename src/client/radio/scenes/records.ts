/** Vinilos: an afternoon digging through crates while the owner picks what plays next. */
import {
  bakeGlow,
  clamp,
  createPixels,
  createRng,
  disc,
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
  type Pixels,
  type SceneFactory,
} from './pixels.ts'
import { paintPasserby, paintShadow, paintSide, type Figure } from './figures.ts'
import { paintBust, type Person } from './people.ts'
import { paintLights, paintSteam, skyline, visibleLights } from './props.ts'
import { paintBoards } from './rooms.ts'
import { ellipse, line, poly } from './shapes.ts'

const WOOD = hex('#a8683f')
const WOOD_LIGHT = hex('#d99a5c')
const WOOD_DARK = hex('#643a2c')
const INK = hex('#1c1420')
const CREAM = hex('#f6e7c9')
const MUSTARD = hex('#dca13c')
const TEAL = hex('#2f7476')
const LAMP = hex('#ffd792')
const TONES = ['#e2694a', '#f0b94f', '#2f8f8c', '#f6e7c9', '#35406e', '#c9506a', '#7fb6a4', '#7a4a8a'].map(hex)

const CUSTOMER: Figure = {
  skin: hex('#9a5f45'),
  hair: hex('#271a20'),
  top: hex('#d9604c'),
  trousers: hex('#39507a'),
  shoes: hex('#f6e7c9'),
  style: 'curly',
}
const OWNER: Person = { skin: hex('#eeb48c'), hair: hex('#8f8a92'), top: hex('#35406e'), style: 'beard', glasses: true }

/** A made-up record sleeve, `size` pixels wide. */
const paintSleeve = (p: Pixels, x: number, y: number, size: number, seed: number) => {
  const rng = createRng(seed * 733 + 11)
  const pick = () => TONES[Math.floor(rng() * TONES.length)]!
  const base = pick()
  let ink = pick()
  while (ink === base) ink = pick()
  let extra = pick()
  while (extra === base || extra === ink) extra = pick()
  const mid = size / 2
  rect(p, x, y, size, size, base)
  const kind = seed % 7
  if (kind === 0) {
    // Sun over stripes
    disc(p, x + mid, y + mid - 1, Math.round(size * 0.28), ink)
    for (let i = 0; i < 3; i++) rect(p, x, y + mid + 1 + i * 3, size, 2, i % 2 === 0 ? extra : base)
  } else if (kind === 1) {
    for (let i = 3; i > 0; i--) disc(p, x + mid, y + mid, Math.round((size * 0.42 * i) / 3), i % 2 === 0 ? extra : ink)
  } else if (kind === 2) {
    poly(p, [[x, y + size], [x + size * 0.4, y + size * 0.3], [x + size * 0.7, y + size]], ink)
    poly(p, [[x + size * 0.4, y + size], [x + size * 0.75, y + size * 0.5], [x + size, y + size]], extra)
    disc(p, x + size - 5, y + 4, 2, CREAM)
  } else if (kind === 3) {
    // A face in the shadows
    disc(p, x + mid, y + mid - 2, Math.round(size * 0.22), ink)
    poly(p, [[x + 3, y + size], [x + mid, y + size * 0.62], [x + size - 3, y + size]], ink)
    rect(p, x + 2, y + 2, size - 8, 1, extra)
  } else if (kind === 4) {
    for (let i = 0; i < size - 1; i += 4) rect(p, x + i, y, 2, size, i % 8 === 0 ? ink : extra)
    rect(p, x + 3, y + mid - 2, size - 6, 5, CREAM)
    rect(p, x + 5, y + mid, size - 10, 1, INK)
  } else if (kind === 5) {
    for (let i = 0; i < 9; i++) rect(p, x + 2 + (i % 3) * ((size - 2) / 3), y + 2 + Math.floor(i / 3) * ((size - 2) / 3), 4, 4, [ink, extra, CREAM][(i * 2 + seed) % 3]!)
  } else {
    poly(p, [[x, y], [x + size, y], [x, y + size]], ink)
    disc(p, x + mid, y + mid, Math.round(size * 0.18), extra)
  }
  rect(p, x, y, size, 1, mix(base, hex('#ffffff'), 0.35))
  rect(p, x + size - 1, y, 1, size, mix(base, INK, 0.35))
}

export const createRecords: SceneFactory = (w, h) => {
  const floor = Math.round(h * 0.76)
  const cx = Math.round(w / 2)
  const counter = floor - 38
  const counterX = cx + 22
  const bins = { y: floor - 32, from: cx - 76, w: 84 }

  // ── Street behind the window ──
  const win = { left: cx - 232, right: cx - 124, top: Math.max(26, floor - 138), bottom: floor - 40 }
  const street = createPixels(w, h)
  gradient(street, win.top, win.bottom, ['#3a3f78', '#6b5490', '#b5688a', '#ef9a7a'], 14)
  const lights = skyline(street, { seed: 71, base: win.bottom, min: 30, max: 72, color: hex('#4a3a6c'), light: hex('#ffcf87'), lit: 0.2, darkBelow: win.bottom - 20 })
  const blinking = visibleLights(street, lights)

  // ── Shop ──
  const room = createPixels(w, h)
  gradient(room, 0, floor, ['#16383f', '#1d4a50', '#24595c', '#2a6464'], 9)
  // Tongue and groove up to the picture rail
  const dado = floor - 44
  for (let x = cx % 9; x < w; x += 9) rect(room, x, 0, 1, dado, hex('#1a4349'))
  rect(room, 0, dado, w, floor - dado, hex('#8a5233'))
  for (let x = cx % 18; x < w; x += 18) rect(room, x, dado, 1, floor - dado, WOOD_DARK)
  rect(room, 0, dado - 2, w, 3, WOOD)
  rect(room, 0, dado - 2, w, 1, WOOD_LIGHT)
  rect(room, 0, floor - 4, w, 4, WOOD_DARK)
  paintBoards(room, floor, ['#9a623f', '#7a4a36', '#54332d', '#352227', '#21171e', '#17111a'], 15)
  // Rug
  for (let y = floor + 9; y < floor + 34 && y < h; y++) {
    const k = (y - floor - 9) / 25
    const half = 78 + k * 20
    for (let x = Math.round(cx - 42 - half); x < cx - 42 + half; x++) {
      if (x < 0 || x >= w) continue
      const u = Math.abs(x - cx + 42) / half
      const edge = u > 0.95 || k < 0.05 || k > 0.93
      const band = Math.abs(u - 0.82) < 0.03 || (Math.abs(k - 0.5) > 0.33 && Math.abs(k - 0.5) < 0.37)
      const diamond = Math.abs(((u * 5) % 1) - 0.5) + Math.abs(k - 0.5) * 1.6 < 0.34
      const color = edge ? CREAM : band ? MUSTARD : diamond ? hex('#e2694a') : hex('#8f3a42')
      room.data[y * w + x] = mix(color, hex('#2b1620'), 0.28 + k * 0.3 + (dither(x, y) - 0.5) * 0.12)
    }
  }

  // Shop window, with plants on the sill
  if (win.right > 0) {
    rect(room, win.left - 4, win.top - 4, win.right - win.left + 8, win.bottom - win.top + 8, WOOD_DARK)
    rect(room, win.left - 4, win.top - 4, win.right - win.left + 8, 1, WOOD_LIGHT)
    rect(room, win.left, win.top, win.right - win.left, win.bottom - win.top, 0)
    rect(room, win.left + 52, win.top, 3, win.bottom - win.top, WOOD_DARK)
    rect(room, win.left, win.top + 24, win.right - win.left, 2, WOOD_DARK)
    rect(room, win.left - 7, win.bottom + 4, win.right - win.left + 14, 4, WOOD)
    rect(room, win.left - 7, win.bottom + 4, win.right - win.left + 14, 1, WOOD_LIGHT)
    for (const [at, color] of [[win.right - 16, '#e2694a'], [win.left + 74, '#f6e7c9']] as const) {
      for (let i = -3; i <= 3; i++) {
        line(room, at, win.bottom - 7, at + i * 4, win.bottom - 22 + Math.abs(i) * 3, 1, hex('#3f8a5f'))
        ellipse(room, at + i * 4, win.bottom - 22 + Math.abs(i) * 3, 2, 3, i % 2 === 0 ? hex('#5fae74') : hex('#3f8a5f'))
      }
      rect(room, at - 5, win.bottom - 7, 11, 11, hex(color))
      rect(room, at - 5, win.bottom - 7, 11, 2, mix(hex(color), hex('#ffffff'), 0.3))
    }
  }

  // ── Sleeves on the wall ──
  const size = 21
  const pitch = 26
  const wallLeft = cx - 112
  const rows = Math.max(3, Math.min(8, Math.floor((dado - 24) / (pitch + 3))))
  for (let row = 0; row < rows; row++) {
    const y = dado - 9 - size - row * (pitch + 3)
    rect(room, wallLeft, y + size, pitch * 5 - 2, 2, WOOD)
    rect(room, wallLeft, y + size + 2, pitch * 5 - 2, 1, hex('#143238'))
    for (let col = 0; col < 5; col++) paintSleeve(room, wallLeft + 1 + col * pitch, y, size, row * 5 + col + 3)
  }

  // ── Behind the counter: the big disc and shelves packed with spines ──
  const signX = counterX + 47
  const signY = dado - 84
  const shelfTop = dado - 52
  const spines = createRng(29)
  const shelves = (left: number, right: number, tops: readonly number[]) => {
    const lowest = Math.max(...tops)
    const highest = Math.min(...tops)
    for (const y of tops) {
      rect(room, left, y - 20, right - left, 20, hex('#152c33'))
      for (let x = left + 1; x < right - 2; ) {
        const thick = spines() < 0.3 ? 2 : 1
        const color = TONES[Math.floor(spines() * TONES.length)]!
        if (spines() < 0.07) {
          x += 4
          continue
        }
        const tall = 15 + Math.floor(spines() * 3)
        rect(room, x, y - tall, thick, tall, mix(color, hex('#1d2a34'), 0.3))
        if (thick === 2) rect(room, x, y - tall + 3, 1, 3, CREAM)
        x += thick + (spines() < 0.4 ? 1 : 0)
      }
      rect(room, left - 2, y, right - left + 4, 3, WOOD)
      rect(room, left - 2, y, right - left + 4, 1, WOOD_LIGHT)
    }
    rect(room, left - 2, highest - 22, 2, lowest - highest + 24, WOOD)
    rect(room, right, highest - 22, 2, lowest - highest + 24, WOOD)
    rect(room, left - 2, highest - 22, right - left + 4, 2, WOOD)
  }
  shelves(counterX + 8, counterX + 88, [shelfTop + 20, shelfTop + 44])
  const wide: number[] = []
  for (let y = dado + 2; y > Math.max(28, dado - 110); y -= 24) wide.push(y)
  if (w > 300) shelves(counterX + 102, w + 10, wide)
  glow(room, signX, signY, 46, 42, hex('#ff8a5c'), 0.3)
  disc(room, signX, signY, 20, INK)

  // ── Crates ──
  const crates = createPixels(w, h)
  const paintBin = (left: number, width: number, seed: number) => {
    const rng = createRng(seed)
    const columns = Math.floor((width - 4) / 20)
    for (let col = 0; col < columns; col++) {
      const x = left + 3 + col * 20
      for (let i = 4; i >= 0; i--) {
        const color = TONES[Math.floor(rng() * TONES.length)]!
        rect(crates, x + (i % 2), bins.y - 5 - i * 2, 17, 8, mix(color, INK, i * 0.1))
        rect(crates, x + (i % 2), bins.y - 5 - i * 2, 17, 1, mix(color, CREAM, 0.4))
      }
      paintSleeve(crates, x, bins.y - 4, 17, seed + col * 3)
      // Divider with the letter worn off
      rect(crates, x + 12 - col * 2, bins.y - 17, 6, 5, CREAM)
      rect(crates, x + 14 - col * 2, bins.y - 15, 2, 1, INK)
    }
    rect(crates, left, bins.y + 4, width, 13, WOOD)
    rect(crates, left, bins.y + 4, width, 2, WOOD_LIGHT)
    for (let x = left + 20; x < left + width - 4; x += 20) rect(crates, x, bins.y + 4, 1, 13, WOOD_DARK)
    rect(crates, left, bins.y + 17, width, 2, WOOD_DARK)
    for (const x of [left + 4, left + width - 7]) rect(crates, x, bins.y + 19, 4, floor + 5 - bins.y - 19, WOOD_DARK)
    // Boxes on the shelf below
    rect(crates, left + 6, floor - 3, width - 12, 2, WOOD)
    for (let i = 0; i < Math.floor((width - 16) / 22); i++) {
      rect(crates, left + 9 + i * 22, floor - 12, 18, 9, i % 2 === 0 ? hex('#7a4a36') : TEAL)
      rect(crates, left + 14 + i * 22, floor - 9, 7, 2, CREAM)
    }
  }
  paintBin(bins.from, bins.w, 41)
  paintBin(bins.from - 128, 64, 57)

  // ── Counter ──
  const front = createPixels(w, h)
  const counterRight = w + 4
  rect(front, counterX, counter + 4, counterRight - counterX, floor + 8 - counter - 4, TEAL)
  for (let x = counterX; x < counterRight; x += 24) {
    rect(front, x, counter + 4, 2, floor + 8 - counter - 4, hex('#225a5e'))
    rect(front, x + 5, counter + 10, 15, floor - counter - 12, hex('#28686b'))
    rect(front, x + 5, counter + 10, 15, 1, hex('#225a5e'))
  }
  rect(front, counterX, floor + 5, counterRight - counterX, 3, INK)
  rect(front, counterX - 3, counter, counterRight - counterX + 3, 4, WOOD)
  rect(front, counterX - 3, counter, counterRight - counterX + 3, 1, WOOD_LIGHT)
  // Turntable, tipped towards us so the disc shows
  const deckX = counterX + 68
  const deckY = counter - 9
  poly(front, [[deckX - 20, deckY - 7], [deckX + 23, deckY - 7], [deckX + 27, counter - 3], [deckX - 24, counter - 3]], hex('#c98a52'))
  rect(front, deckX - 24, counter - 3, 52, 3, WOOD_DARK)
  ellipse(front, deckX - 2, deckY, 17, 5, hex('#8d8790'))
  // Amp, and a pile waiting to be filed
  const amp = deckX + 34
  rect(front, amp, counter - 15, 40, 15, hex('#cfc6bb'))
  rect(front, amp, counter - 15, 40, 1, hex('#fff6e4'))
  rect(front, amp + 3, counter - 12, 20, 8, INK)
  for (const dx of [27, 34]) disc(front, amp + dx, counter - 7, 2, hex('#6b6570'))
  for (let i = 0; i < 6; i++) rect(front, amp + 52 + (i % 2), counter - 2 - i * 2, 22, 2, TONES[(i * 3 + 1) % 8]!)
  // Flyers
  rect(front, counterX + 2, counter - 2, 10, 2, MUSTARD)
  rect(front, counterX + 3, counter - 3, 10, 1, CREAM)

  // ── Lamps ──
  const hanging = createPixels(w, h)
  const low = Math.max(22, dado - 112)
  // On tall walls this one stays over the top shelf, so its cord never crosses a sleeve
  const high = Math.min(low, dado - 50 - (rows - 1) * (pitch + 3))
  const lamps = ([[cx - 176, low], [cx - 50, high], [signX, low], [cx + 168, low]] as const).filter(([x, y]) => x !== signX || y < signY - 24)
  for (const [x, lampY] of lamps) {
    rect(hanging, x, 0, 1, lampY, INK)
    ellipse(hanging, x, lampY + 4, 11, 6, MUSTARD)
    rect(hanging, x - 11, lampY + 5, 23, 8, 0)
    rect(hanging, x - 11, lampY + 4, 23, 2, hex('#a87327'))
    rect(hanging, x - 4, lampY + 6, 9, 2, hex('#fff6dc'))
    line(hanging, x - 7, lampY + 1, x - 3, lampY - 1, 1, hex('#f6cf7a'))
  }
  const pools = lamps.map(([x, lampY]) => bakeGlow(w, h, x, lampY + 42, 76, 58, lampY + 7))

  const customer = bins.from - 18
  const ground = floor + 6
  return {
    paint(out, t, { rain, storm }) {
      const weather = Math.max(rain, storm)
      out.data.set(street.data)
      paintLights(out, blinking, t)
      paintFlash(out, lightning(t, storm) * 0.25, hex('#ffe9ee'), win.bottom)
      if (win.right > 0) {
        const span = win.right - win.left + 80
        for (const [speed, tall, offset] of [[6, 52, 20], [-5, 48, 110]] as const) {
          const at = (((t * speed + offset) % span) + span) % span
          paintPasserby(out, Math.round(win.left - 40 + at), win.bottom + 8, tall, hex('#2f2850'), speed > 0 ? 1 : -1, t)
        }
      }
      paintRain(out, t, weather, hex('#ffe0dc'), win.bottom)
      overlay(out, room)

      // The disc on the wall turns at the same speed as the one that plays
      const spin = t * 1.15
      for (let r = 7; r < 20; r += 3) {
        for (let a = 0; a < 7; a++) {
          const angle = spin + a * 0.09
          for (const side of [0, Math.PI]) rect(out, signX + Math.cos(angle + side) * r, signY + Math.sin(angle + side) * r, 1, 1, hex('#5a4a5e'))
        }
      }
      for (let a = 0; a < 132; a++) rect(out, signX + Math.cos(a * 0.0476) * 21, signY + Math.sin(a * 0.0476) * 21, 1, 1, hex('#ff9a6a'))
      disc(out, signX, signY, 6, hex('#e2694a'))
      rect(out, signX + Math.cos(spin) * 4, signY + Math.sin(spin) * 4, 2, 2, CREAM)
      disc(out, signX, signY, 1, INK)

      // The owner nods along, and reads the back of a sleeve
      const ox = counterX + 24
      const nod = Math.sin(t * 2.2) > 0.45 ? 1 : 0
      paintBust(out, ox, counter + 1, OWNER, { nod })
      const lift = Math.sin(t * 0.4) > 0 ? 1 : 0
      for (const side of [-1, 1]) {
        const sleeve = mix(OWNER.top, INK, side === -1 ? 0.3 : 0.1)
        line(out, ox + side * 12, counter - 17, ox + side * 13, counter - 7 - lift, 5, sleeve)
        line(out, ox + side * 13, counter - 7 - lift, ox + side * 9, counter - 9 - lift, 4, sleeve)
      }
      paintSleeve(out, ox - 8, counter - 17 - lift, 17, 24)
      for (const side of [-1, 1]) rect(out, ox + side * 9 - 1, counter - 11 - lift, 3, 4, OWNER.skin)
      overlay(out, front)

      // Platter
      ellipse(out, deckX - 2, deckY - 1, 16, 4, INK)
      for (let i = 0; i < 9; i++) {
        const a = spin * 1.6 + i * 0.12
        for (const side of [0, Math.PI]) for (const r of [9, 12]) rect(out, deckX - 2 + Math.cos(a + side) * r, deckY - 1 + Math.sin(a + side) * r * 0.26, 1, 1, hex('#6b6078'))
      }
      ellipse(out, deckX - 2, deckY - 1, 5, 1, hex('#e2694a'))
      rect(out, deckX - 2 + Math.cos(spin * 1.6) * 4, deckY - 1 + Math.sin(spin * 1.6), 2, 1, CREAM)
      const arm = Math.sin(t * 0.05) * 2
      disc(out, deckX + 20, deckY - 5, 2, hex('#dfe4e8'))
      line(out, deckX + 20, deckY - 5, deckX + 9 - arm, deckY + 2, 1, hex('#f4f0e6'))
      rect(out, deckX + 8 - arm, deckY + 1, 3, 2, hex('#dfe4e8'))
      // The needles of the amp
      for (const [i, dx] of [5, 15].entries()) {
        const swing = Math.sin(t * 2.2 + i) * 2 + Math.sin(t * 3.7 + i * 2)
        rect(out, amp + dx - 1, counter - 11, 8, 6, LAMP)
        line(out, amp + dx + 2, counter - 6, amp + dx + 2 + swing, counter - 10, 1, hex('#8a3a2c'))
      }
      const mug = counterX + 38
      paintSteam(out, mug + 1, counter - 9, t, hex('#fff2dc'), 9)
      rect(out, mug, counter - 7, 6, 7, CREAM)
      rect(out, mug + 4, counter - 7, 2, 7, hex('#d9c3a0'))

      // Digging: flips one, looks at it, lets it fall back
      const turn = t % 3.2
      const flip = clamp(Math.min(turn * 1.1, (3.2 - turn) * 1.6))
      const which = Math.floor(t / 3.2)
      paintShadow(out, bins.from - 96, floor + 5, 32, 0.4)
      paintShadow(out, bins.from + bins.w / 2, floor + 5, bins.w / 2, 0.4)
      overlay(out, crates)
      const sx = bins.from + 3
      const raised = Math.round(flip * 9)
      paintSleeve(out, sx + 1, bins.y - 8 - raised, 17, 60 + (which % 9) * 4)
      for (let i = 0; i < 4; i++) {
        const color = TONES[(i * 3 + which) % 8]!
        rect(out, sx + (i % 2), bins.y - 3 + i * 2, 17, 7 - i, color)
        rect(out, sx + (i % 2), bins.y - 3 + i * 2, 17, 1, mix(color, CREAM, 0.4))
      }
      rect(out, bins.from, bins.y + 4, 21, 13, WOOD)
      rect(out, bins.from, bins.y + 4, 21, 2, WOOD_LIGHT)
      rect(out, bins.from + 20, bins.y + 4, 1, 13, WOOD_DARK)
      paintShadow(out, customer, ground, 13, 0.45)
      paintSide(out, customer, ground, CUSTOMER, {
        hand: [22, 23 - raised],
        farHand: [25, 27],
        nod: 1 + (Math.sin(t * 2.2 + 0.4) > 0.6 ? 1 : 0),
      })
      // Tote bag
      line(out, customer - 2, ground - 60, customer - 7, ground - 38, 1, CREAM)
      rect(out, customer - 13, ground - 38, 13, 15, CREAM)
      disc(out, customer - 7, ground - 31, 4, INK)
      disc(out, customer - 7, ground - 31, 1, hex('#e2694a'))

      overlay(out, hanging)
      pools.forEach((pool, i) => pool(out, LAMP, 0.24 + Math.sin(t * 0.5 + i * 1.3) * 0.015))
    },
  }
}
