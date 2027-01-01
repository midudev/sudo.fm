/** Centro de datos: night shift in the cold aisle, with thousands of tiny lights for company. */
import {
  bakeGlow,
  clamp,
  createPixels,
  disc,
  dither,
  glow,
  hex,
  mix,
  noise,
  overlay,
  rect,
  tint,
  type Color,
  type SceneFactory,
} from './pixels.ts'
import { paintShadow, paintSide, type Figure } from './figures.ts'
import { line, poly } from './shapes.ts'

const VOID = hex('#050a12')
const RACK = hex('#0e1a28')
const RACK_LIGHT = hex('#1b3144')
const RACK_EDGE = hex('#2f5568')
const FLOOR = hex('#0c1722')
const FLOOR_LIGHT = hex('#14283a')
const COLD = hex('#a8f4f0')
const CYAN = hex('#49d8dc')
const STEEL = hex('#8fa6b5')
const STEEL_DARK = hex('#4b6172')
const LEDS = ['#6dffb0', '#4fe3e6', '#4fe3e6', '#6dffb0', '#5aa2ff', '#ffc46b'].map(hex)

const TECHNICIAN: Figure = {
  skin: hex('#d99a6e'),
  hair: hex('#2b1d28'),
  top: hex('#e07a4c'),
  trousers: hex('#35506e'),
  shoes: hex('#e8eef2'),
  style: 'beard',
  headphones: true,
}

// The aisle, measured in pixels at the depth where the technician stands
const SIDE = 104
const GROUND = 80
const RACK_TOP = -64
const CEILING = -104
const END = 7
const RACK_WIDTH = 0.3
const UNIT = 6

/** A light on the front of a server: which one it is, and how it behaves. */
interface Led {
  at: number
  color: Color
  base: Color
  speed: number
  phase: number
  /** 1 on the racks, less on the floor that mirrors them. */
  level: number
}

const pick = (a: number, b: number, seed: number) => noise(a * 7.31 + 0.5, b * 5.17 + 0.5, seed)

export const createServers: SceneFactory = (w, h) => {
  const cx = Math.round(w / 2)
  const eye = Math.round(h * 0.47)
  const ground = eye + GROUND
  const room = createPixels(w, h)
  const leds: Led[] = []

  /** Front of the racks at depth `z` and height `v`. */
  const rackAt = (side: number, z: number, v: number): { color: Color; led: Led | null } => {
    const rack = Math.floor(z / RACK_WIDTH)
    const along = z / RACK_WIDTH - rack
    const unit = Math.floor((v - RACK_TOP) / UNIT)
    const inside = (v - RACK_TOP) / UNIT - unit
    if (along < 0.05 || along > 0.95) return { color: along < 0.05 ? RACK_EDGE : VOID, led: null }
    if (v < RACK_TOP + 2) return { color: RACK_EDGE, led: null }
    if (v > GROUND - 5) return { color: VOID, led: null }
    const id = rack * 97 + unit + (side > 0 ? 4000 : 0)
    const kind = pick(rack + (side > 0 ? 50 : 0), Math.floor(unit / 2), 3)
    if (inside < 0.2) return { color: VOID, led: null }
    // Empty slots, drives and switches
    if (kind < 0.24) return { color: mix(VOID, RACK, 0.6), led: null }
    const cell = Math.floor(along * 16)
    const lit = cell >= 2 && cell <= 13 && inside > 0.4 && inside < 0.8 && pick(id * 0.37, cell, 8) > (kind > 0.6 ? 0.48 : 0.6)
    const face = cell % 4 === 3 ? RACK : kind > 0.6 ? mix(RACK, RACK_LIGHT, 0.45) : RACK_LIGHT
    if (!lit) return { color: inside < 0.34 ? mix(face, RACK_EDGE, 0.4) : face, led: null }
    const tone = pick(cell, id * 0.71, 12)
    const color = LEDS[Math.min(5, Math.floor(tone * tone * 7))]!
    const still = pick(id, cell, 21) < 0.45
    return { color: face, led: { at: 0, color, base: face, speed: still ? 0 : 0.25 + pick(cell, id, 31) * 0.9, phase: pick(id, cell, 41) * 60, level: 1 } }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const dx = x - cx + 0.5
      const dy = y - eye + 0.5
      const side = Math.sign(dx)
      const zSide = SIDE / Math.abs(dx)
      const zFloor = dy > 0 ? GROUND / dy : Infinity
      const zCeiling = dy < 0 ? CEILING / dy : Infinity
      const z = Math.min(zSide, zFloor, zCeiling)
      const far = clamp((z - 0.6) / 4.4)
      const fog = (color: Color) => mix(color, hex('#1f6a78'), Math.floor(far ** 1.3 * 9 + dither(x, y)) / 15)

      if (z >= END) {
        // Glass doors at the end, with the office lights on behind
        const u = dx * END
        const v = dy * END
        const frame = Math.abs(u) < 5 || Math.abs(u) > SIDE - 12 || v < RACK_TOP + 6
        room.data[i] = frame ? hex('#17465a') : mix(hex('#c9fbf4'), hex('#5fc4c9'), clamp((v + 60) / 150))
        continue
      }
      if (z === zSide) {
        const v = dy * z
        if (v < RACK_TOP) {
          // Above the racks: pipes and trays full of cable
          const tray = (v - RACK_TOP) / (CEILING - RACK_TOP)
          const color = tray < 0.2 ? VOID : tray < 0.3 ? STEEL_DARK : tray < 0.56 ? (Math.floor(tray * 40) % 2 === 0 ? hex('#1d5a70') : hex('#123a4c')) : tray < 0.62 ? STEEL_DARK : VOID
          room.data[i] = fog(mix(color, VOID, 0.25))
          continue
        }
        const { color, led } = rackAt(side, z, v)
        room.data[i] = fog(color)
        if (led) leds.push({ ...led, at: i, base: room.data[i]!, level: 1 - far * 0.45 })
        continue
      }
      if (z === zCeiling) {
        const u = dx * z
        const panel = z % 0.9
        const light = Math.abs(u) < 15 && panel > 0.14 && panel < 0.78
        room.data[i] = light ? mix(COLD, hex('#ffffff'), Math.abs(u) < 9 ? 0.7 : 0.1) : fog(Math.abs(u) < 20 ? RACK_EDGE : Math.floor(z * 5) % 2 === 0 ? hex('#0b1521') : hex('#0e1b29'))
        continue
      }
      // Raised floor: tiles, and everything else mirrored in them
      const u = dx * z
      const tile = ((u / 34) % 1 + 1) % 1
      const seam = tile < 0.05 || (z * 3.3) % 1 < 0.05
      const vent = Math.abs(u) < 17 && Math.floor(z * 3.3) % 2 === 0 && Math.floor(tile * 9) % 2 === 1
      let color = seam ? VOID : vent ? mix(FLOOR, VOID, 0.6) : mix(FLOOR, FLOOR_LIGHT, clamp(far * 2 + 0.25))
      const mirrored = 2 * GROUND - dy * zSide
      const zLamp = (2 * GROUND - CEILING) / dy
      if (zLamp < zSide && Math.abs(dx * zLamp) < 15 && zLamp % 0.9 > 0.14 && zLamp % 0.9 < 0.78) color = mix(color, COLD, 0.34)
      else if (mirrored > RACK_TOP && zSide < END) {
        const seen = rackAt(side, zSide, mirrored)
        color = mix(color, seen.color, 0.3)
        if (seen.led && dither(x, y) > 0.3) leds.push({ ...seen.led, at: i, base: fog(color), level: 0.34 })
      }
      room.data[i] = fog(color)
    }
  }
  glow(room, cx, eye, 74, 62, COLD, 0.5)
  glow(room, cx, eye + CEILING * 0.9, 190, 70, hex('#5fd0d8'), 0.2)
  for (const led of leds) led.base = room.data[led.at]!

  // ── Crash cart, seen from the side ──
  const person = cx - 40
  const cart = person + 20
  const props = createPixels(w, h)
  const top = ground - 46
  rect(props, cart, top, 46, 3, STEEL)
  rect(props, cart, top, 46, 1, hex('#dbe8ee'))
  for (const dx of [2, 41]) rect(props, cart + dx, top + 3, 3, 38, STEEL_DARK)
  rect(props, cart + 2, ground - 16, 42, 2, STEEL)
  rect(props, cart + 8, ground - 26, 26, 10, hex('#26415a'))
  rect(props, cart + 8, ground - 26, 26, 1, hex('#4b6f8c'))
  for (let i = 0; i < 4; i++) rect(props, cart + 11 + i * 5, ground - 22, 3, 2, i === 3 ? LEDS[0]! : hex('#16283a'))
  for (const dx of [3, 42]) {
    rect(props, cart + dx - 1, ground - 5, 4, 4, hex('#101a26'))
    rect(props, cart + dx, ground - 4, 1, 1, STEEL)
  }
  // Mug
  rect(props, cart + 36, top - 7, 6, 7, hex('#e07a4c'))
  rect(props, cart + 36, top - 7, 2, 7, hex('#ffb088'))
  rect(props, cart + 42, top - 6, 1, 4, hex('#e07a4c'))
  // Laptop
  rect(props, cart + 2, top - 2, 20, 2, STEEL)
  poly(props, [[cart + 20, top - 1], [cart + 23, top - 1], [cart + 29, top - 19], [cart + 26, top - 19]], hex('#c9d8e0'))
  line(props, cart + 20, top - 3, cart + 25, top - 18, 1, hex('#e9ffff'))

  // A network cable from the laptop to the rack on the right
  const plugX = cx + Math.round(SIDE / 1.28)
  const plugY = eye + 34
  const cable = (out: typeof room, sag: number) => {
    for (let i = 0; i <= 60; i++) {
      const k = i / 60
      const x = cart + 22 + (plugX - cart - 22) * k
      const y = top - 1 + (plugY - top + 1) * k + Math.sin(k * Math.PI) * sag
      rect(out, x, y, 1, 1, hex('#ffd36b'))
      rect(out, x, y + 1, 1, 1, hex('#a0702f'))
    }
  }

  // A box of spares: coiled cables and a couple of drives
  const box = cx + 52
  const boxTop = ground - 14
  const crate = createPixels(w, h)
  for (const [dx, tall, color] of [[-15, 9, STEEL], [-9, 12, STEEL_DARK], [13, 10, STEEL]] as const) {
    rect(crate, box + dx, boxTop - tall, 5, tall, color)
    rect(crate, box + dx, boxTop - tall, 5, 1, hex('#dbe8ee'))
    rect(crate, box + dx + 1, boxTop - tall + 3, 2, 1, LEDS[0]!)
  }
  for (const [dx, r, color] of [[1, 7, '#5aa2ff'], [7, 5, '#ffd36b']] as const) {
    disc(crate, box + dx, boxTop - 2, r, hex(color))
    disc(crate, box + dx, boxTop - 2, r - 1, mix(hex(color), VOID, 0.3))
    disc(crate, box + dx, boxTop - 2, r - 2, hex(color))
    disc(crate, box + dx, boxTop - 2, Math.max(1, r - 4), VOID)
  }
  rect(crate, box - 20, boxTop, 40, 21, hex('#8a6244'))
  rect(crate, box - 20, boxTop, 40, 2, hex('#c0906a'))
  rect(crate, box + 13, boxTop + 2, 7, 19, hex('#654431'))
  rect(crate, box - 3, boxTop, 6, 10, hex('#c9a884'))
  rect(crate, box - 16, boxTop + 13, 9, 4, hex('#d9c7b0'))

  const screenLight = bakeGlow(w, h, person + 22, top - 16, 30, 30)

  return {
    paint(out, t) {
      out.data.set(room.data)
      for (const { at, color, base, speed, phase, level } of leds) {
        // Some are always on; the rest work in bursts
        const on = speed === 0 || noise(t * speed + phase, phase, 51) > 0.46
        out.data[at] = mix(base, color, on ? 0.92 * level : 0.14 * level)
      }
      // Packets travel along the trays
      for (let i = 0; i < 10; i++) {
        const side = i % 2 === 0 ? 1 : -1
        const way = i % 3 === 0 ? -1 : 1
        const k = (((t * 0.055 * way + i * 0.137) % 1) + 1) % 1
        const z = 0.42 * (END / 0.42) ** k
        const v = CEILING * (i % 4 < 2 ? 0.8 : 0.74)
        for (let n = 0; n < 5; n++) {
          const at = z * (1 + n * 0.02)
          tint(out, cx + (side * SIDE) / at, eye + v / at, CYAN, 0.9 - n * 0.16)
        }
      }

      cable(out, 30 + Math.sin(t * 0.7) * 1.2)
      rect(out, plugX - 1, plugY - 1, 4, 3, hex('#ffd36b'))

      paintShadow(out, box, boxTop + 21, 24, 0.5)
      overlay(out, crate)

      paintShadow(out, person, ground, 14, 0.5)
      paintShadow(out, cart + 22, ground, 26, 0.45)
      const typing = Math.sin(t * 0.55) > -0.4
      const press = typing ? Math.round(Math.sin(t * 9)) : 0
      overlay(out, props)
      paintSide(out, person, ground, TECHNICIAN, {
        hand: [27, 12 + (press > 0 ? 1 : 0)],
        farHand: [30, 12 + (press < 0 ? 1 : 0)],
        nod: Math.sin(t * 2.3) > 0.55 ? 1 : 0,
      })
      screenLight(out, hex('#bff6ff'), 0.34)
      glow(out, cx, eye, 30, 26, COLD, 0.2 + Math.sin(t * 0.4) * 0.03)
    },
  }
}
