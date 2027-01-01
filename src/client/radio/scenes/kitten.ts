/** Gatito: a cat on a rooftop, seen from behind, watching the moon rise. */
import {
  createPixels,
  createStars,
  disc,
  dot,
  glow,
  gradient,
  hex,
  lightning,
  overlay,
  paintFlash,
  paintRain,
  paintStars,
  rect,
  type SceneFactory,
} from './pixels.ts'

const CAT = hex('#120e20')
const RIM = hex('#6d4668')
const MOON = hex('#f6e2bd')
const MOON_SHADE = hex('#ecd0a6')
const ROOF = hex('#1a1430')
const ROOF_LINE = hex('#261d40')
const ROOF_EDGE = hex('#4c3560')

/** Half-widths per row, from the top of the head to the base of a sitting cat. */
const HEAD = [5, 8, 10, 11, 12, 12, 13, 13, 13, 12, 12, 11, 10, 8]
const BODY = [7, 7, 8, 9, 10, 10, 11, 12, 12, 13, 14, 14, 15, 15, 16, 16, 17, 17, 17, 18, 18, 18, 18, 18, 18, 17]
const CAT_HEIGHT = HEAD.length + BODY.length + 5

export const createKitten: SceneFactory = (w, h) => {
  const ridge = Math.round(h * 0.7)
  const cx = Math.round(w * 0.5)
  const moonR = Math.round(Math.min(w, h) * 0.2)
  const moonY = ridge - Math.round(moonR * 1.22)
  const catX = cx + Math.round(moonR * 0.18)

  const back = createPixels(w, h)
  gradient(back, 0, ridge + 4, ['#14112b', '#211a45', '#3b2762', '#643877', '#96507f', '#c8727f'], 16)
  glow(back, cx, moonY, moonR * 2.6, moonR * 2.6, hex('#f2b9a0'), 0.42)
  disc(back, cx, moonY, moonR, MOON)
  disc(back, cx - Math.round(moonR * 0.42), moonY - Math.round(moonR * 0.3), Math.round(moonR * 0.2), MOON_SHADE)
  disc(back, cx - Math.round(moonR * 0.6), moonY + Math.round(moonR * 0.22), Math.round(moonR * 0.1), MOON_SHADE)
  disc(back, cx + Math.round(moonR * 0.34), moonY - Math.round(moonR * 0.52), Math.round(moonR * 0.12), MOON_SHADE)
  disc(back, cx - Math.round(moonR * 0.1), moonY - Math.round(moonR * 0.7), Math.round(moonR * 0.07), MOON_SHADE)

  const front = createPixels(w, h)
  // Roof: one ridge line and rows of tiles that fade into the dark.
  rect(front, 0, ridge, w, h - ridge, ROOF)
  rect(front, 0, ridge, w, 1, ROOF_EDGE)
  rect(front, 0, ridge + 1, w, 2, ROOF_LINE)
  for (let row = 0; row < 3; row++) {
    const y = ridge + 9 + row * 9
    for (let x = (row % 2) * 7 - 7; x < w; x += 14) {
      rect(front, x + 2, y + 2, 10, 1, ROOF_LINE)
      dot(front, x + 1, y + 1, ROOF_LINE)
      dot(front, x + 12, y + 1, ROOF_LINE)
    }
  }
  // Chimney
  const chimney = Math.round(w * 0.2)
  rect(front, chimney, ridge - 24, 20, 26, ROOF)
  rect(front, chimney - 2, ridge - 28, 24, 5, ROOF)
  rect(front, chimney - 2, ridge - 28, 24, 1, ROOF_EDGE)
  rect(front, chimney + 19, ridge - 23, 1, 23, ROOF_LINE)

  // Cat, with a thin rim of moonlight
  const top = ridge - CAT_HEIGHT + 1
  const spans = [...HEAD.map((half) => [catX - 1, half] as const), ...BODY.map((half) => [catX, half] as const)]
  spans.forEach(([x, half], i) => {
    const y = top + 5 + i
    rect(front, x - half, y, half * 2 + 1, 1, CAT)
    dot(front, x - half, y, RIM)
    dot(front, x + half, y, RIM)
  })

  // Ears: wide triangles, upright on the outside and sloping towards the head
  for (let i = 0; i < 10; i++) {
    const width = Math.round(1 + i * 0.85)
    const outer = 11 + Math.round(i * 0.12)
    for (const side of [-1, 1]) {
      const from = catX - 1 + side * outer
      rect(front, side < 0 ? from : from - width + 1, top + i - 1, width, 1, CAT)
      dot(front, from, top + i - 1, RIM)
      if (i < 6) dot(front, from - side * (width - 1), top + i - 1, RIM)
    }
  }

  const stars = createStars(w, Math.round(ridge * 0.7), 11, 0.8).filter(
    (s) => Math.hypot(s.x - cx, s.y - moonY) > moonR + 10,
  )

  return {
    paint(out, t, { rain, storm }) {
      out.data.set(back.data)
      paintStars(out, stars, t, MOON)
      paintFlash(out, lightning(t, storm) * 0.22, hex('#d9c8f0'), ridge)
      overlay(out, front)

      // The tail is the only thing that moves: a slow sway along the ridge.
      const sway = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 0.37) * 0.5
      let x = catX + 15
      let y = ridge - 3
      for (let i = 0; i < 36; i++) {
        const k = i / 35
        const angle = -0.12 - k * (1.5 + sway * 0.5) + Math.max(0, k - 0.62) * (4.2 + sway)
        x += Math.cos(angle)
        y += Math.sin(angle)
        const thick = k > 0.9 ? 2 : 3
        rect(out, x, y - 1, thick, thick, CAT)
        if (i > 6) dot(out, x + (k > 0.5 ? thick : 1), y - (k > 0.5 ? 0 : 2), RIM)
      }
      paintRain(out, t, Math.max(rain, storm), hex('#cdbfe6'))
    },
  }
}
