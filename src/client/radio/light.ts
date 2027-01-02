/**
 * The light of the start screen. The place sleeps in the dark and the pointer
 * carries a lantern that wakes up what it touches. When the music starts, that
 * same light grows from there until it fills the place.
 *
 * It works on the art, before the CRT, so its edge is made of the same dithered
 * pixels as the scene and the lamps under it bloom.
 */
import { dither, type Pixels } from './scenes/pixels.ts'

/** What is left of a color in the dark. */
const DARK_BRIGHTNESS = 0.42
const DARK_SATURATION = 0.7
/** Steps from the dark to the light, each one dithered into the next. */
const BANDS = 5
/** The higher, the wider the fully lit center and the harder the edge. */
const STRENGTH = 1.6
/** Part of the radius that is fully lit. */
const CORE = Math.sqrt(1 - 1 / STRENGTH)
/** Radius of the lantern, in short sides of the screen. */
const LANTERN = 0.42
/** Time constants: the lantern trails the pointer a little, and the place takes longer to wake up. */
const FOLLOW_MS = 70
const LANTERN_MS = 130
const WAKE_MS = 380

const BRIGHTNESS = Float64Array.from({ length: BANDS }, (_, band) => DARK_BRIGHTNESS + ((1 - DARK_BRIGHTNESS) * band) / BANDS)
const SATURATION = Float64Array.from({ length: BANDS }, (_, band) => DARK_SATURATION + ((1 - DARK_SATURATION) * band) / BANDS)

export type Light = ReturnType<typeof createLight>

/** Positions go from 0 to 1, so they survive a change of size. Radii are in art pixels. */
export const createLight = (startsWaiting: boolean) => {
  let waiting = startsWaiting
  let held = false
  let lit = !startsWaiting
  let moving = false
  let x = 0.5
  let y = 0.5
  let aimX = 0.5
  let aimY = 0.5
  let radius = 0

  return {
    /** It has not reached its place yet, so it needs every frame of the screen. */
    get moving() {
      return moving
    },

    /** The pointer is there, or nowhere. */
    aim(point: { x: number; y: number } | null) {
      if (!waiting || (!point && !held)) return
      moving = true
      held = point !== null
      if (!point) return
      aimX = point.x
      aimY = point.y
      // It lights up where the pointer came in instead of travelling there in the dark.
      if (radius < 1) {
        x = aimX
        y = aimY
      }
    },

    setWaiting(next: boolean) {
      if (next === waiting) return
      waiting = next
      held = false
      lit = false
      moving = true
    },

    /** Moves forward `elapsed` milliseconds over a picture of `w` × `h`. */
    move(elapsed: number, w: number, h: number) {
      if (!moving) return
      const follow = 1 - Math.exp(-elapsed / FOLLOW_MS)
      x += (aimX - x) * follow
      y += (aimY - y) * follow

      const farthest = Math.hypot(Math.max(x, 1 - x) * w, Math.max(y, 1 - y) * h)
      const goal = waiting ? (held ? Math.min(w, h) * LANTERN : 0) : (farthest / CORE) * 1.1
      radius += (goal - radius) * (1 - Math.exp(-elapsed / (waiting ? LANTERN_MS : WAKE_MS)))

      if (!waiting) {
        lit = radius * CORE >= farthest
        moving = !lit
        return
      }
      const arrived = Math.abs(goal - radius) < 0.5 && Math.abs(aimX - x) * w < 0.5 && Math.abs(aimY - y) * h < 0.5
      if (!arrived) return
      radius = goal
      x = aimX
      y = aimY
      moving = false
    },

    /** Leaves in the dark whatever the light does not reach. Free once everything is lit. */
    paint({ w, h, data }: Pixels) {
      if (lit) return
      const reach = radius * radius
      // When the lantern is off, every pixel sits in band 0: skip distance & dither math.
      if (reach === 0) {
        const brightness = BRIGHTNESS[0]!
        const color = brightness * SATURATION[0]!
        const greyScale = brightness - color
        for (let i = 0; i < data.length; i++) {
          const pixel = data[i]!
          const r = pixel & 0xff
          const g = (pixel >>> 8) & 0xff
          const b = (pixel >>> 16) & 0xff
          const grey = (r * 0.299 + g * 0.587 + b * 0.114) * greyScale
          data[i] = (0xff000000 | ((b * color + grey) << 16) | ((g * color + grey) << 8) | (r * color + grey)) >>> 0
        }
        return
      }
      const cx = x * w
      const cy = y * h
      for (let py = 0, i = 0; py < h; py++) {
        const dy = py + 0.5 - cy
        for (let px = 0; px < w; px++, i++) {
          const dx = px + 0.5 - cx
          const squared = dx * dx + dy * dy
          const band = squared < reach ? Math.floor((1 - squared / reach) * STRENGTH * BANDS + dither(px, py)) : 0
          if (band >= BANDS) continue
          const brightness = BRIGHTNESS[band]!
          const color = brightness * SATURATION[band]!
          const pixel = data[i]!
          const r = pixel & 0xff
          const g = (pixel >>> 8) & 0xff
          const b = (pixel >>> 16) & 0xff
          const grey = (r * 0.299 + g * 0.587 + b * 0.114) * (brightness - color)
          data[i] = (0xff000000 | ((b * color + grey) << 16) | ((g * color + grey) << 8) | (r * color + grey)) >>> 0
        }
      }
    },
  }
}
