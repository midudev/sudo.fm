/** Whole people: standing, from the side and from behind. Same size as the busts in `people.ts`. */
import { clamp, disc, hex, mix, rect, tint, type Color, type Pixels } from './pixels.ts'
import { paintBust, type Person } from './people.ts'
import { ellipse, line, poly, type Point } from './shapes.ts'

const INK = hex('#241820')
const PHONES = hex('#f3e6cf')

export interface Figure extends Person {
  trousers: Color
  shoes: Color
}

/** Soft contact shadow under somebody or something. */
export const paintShadow = (out: Pixels, x: number, y: number, half: number, amount = 0.4): void => {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -half; dx <= half; dx++) if (Math.abs(dx) + Math.abs(dy) * half * 0.3 <= half) tint(out, x + dx, y + dy, INK, amount)
  }
}

/** Shapes measured from a point that can face either way. */
export const facingPen = (out: Pixels, x: number, y: number, facing: 1 | -1) => ({
  rect: (dx: number, dy: number, w: number, h: number, color: Color) =>
    rect(out, facing === 1 ? x + dx : x - dx - w + 1, y + dy, w, h, color),
  line: (x0: number, y0: number, x1: number, y1: number, thick: number, color: Color) =>
    line(out, x + x0 * facing, y + y0, x + x1 * facing, y + y1, thick, color),
  ellipse: (dx: number, dy: number, rx: number, ry: number, color: Color) => ellipse(out, x + dx * facing, y + dy, rx, ry, color),
  poly: (points: readonly Point[], color: Color) => poly(out, points.map(([dx, dy]) => [x + dx * facing, y + dy] as const), color),
})

export interface SidePose {
  facing?: 1 | -1
  seated?: boolean
  /** Where the near hand goes, from the shoulder. */
  hand?: Point
  farHand?: Point
  nod?: number
  eyes?: 'open' | 'closed'
}

/** Seen from the side. `y` is the ground; seated, the seat is 20 pixels above it. */
export const paintSide = (out: Pixels, x: number, y: number, who: Figure, pose: SidePose = {}): void => {
  const { facing = 1, seated = false, hand = [14, 16], farHand, nod = 0, eyes = 'open' } = pose
  const { skin, hair, top, trousers, shoes, style } = who
  const hip = seated ? -22 : -37
  const p = facingPen(out, x, y, facing)
  const far = mix(trousers, INK, 0.35)
  const shade = mix(top, INK, 0.32)
  const arm = ([hx, hy]: Point, color: Color) => {
    const sy = hip - 25
    const bend = clamp(1 - Math.hypot(hx, hy) / 30) * 9 + 1
    const ex = hx * 0.42 - bend * 0.35
    const ey = hy * 0.5 + bend
    p.line(0, sy, ex, sy + ey, 6, color)
    p.line(ex, sy + ey, hx - 1, sy + hy, 5, color)
    p.ellipse(hx + 1, sy + hy, 2, 2, color === shade ? mix(skin, INK, 0.2) : skin)
  }
  const shoe = (sx: number, color: Color) => {
    p.rect(sx - 3, -4, 7, 2, color)
    p.rect(sx - 3, -2, 9, 1, color)
    p.rect(sx - 3, -1, 9, 1, mix(color, INK, 0.5))
  }

  if (farHand) arm(farHand, shade)
  if (seated) {
    p.line(2, hip, 15, hip, 6, far)
    p.line(15, hip, 13, -6, 5, far)
    shoe(13, mix(shoes, INK, 0.3))
    p.line(0, hip, 17, hip + 1, 7, trousers)
    p.line(17, hip + 1, 18, -6, 5, trousers)
    shoe(18, shoes)
  } else {
    p.line(-1, hip, -3, -6, 6, far)
    shoe(-3, mix(shoes, INK, 0.3))
    p.line(0, hip, 2, -6, 7, trousers)
    shoe(2, shoes)
  }
  p.poly([[-8, hip + 4], [8, hip + 4], [7, hip - 20], [5, hip - 28], [-3, hip - 30], [-8, hip - 25]], top)
  p.poly([[-8, hip + 4], [-4, hip + 4], [-5, hip - 26], [-8, hip - 25]], shade)

  const hy = hip - 39 + nod
  p.rect(-1, hip - 33, 5, 5, mix(skin, INK, 0.25))
  if (style === 'bun') p.ellipse(-8, hy - 6, 4, 4, hair)
  if (style === 'long') p.poly([[-9, hy - 4], [2, hy - 8], [0, hy + 8], [-3, hy + 17], [-10, hy + 15]], hair)
  if (style === 'curly') for (const [dx, dy, r] of [[-5, -5, 5], [0, -8, 5], [-8, 0, 4], [4, -7, 3], [-5, 4, 4]] as const) p.ellipse(dx, hy + dy, r, r, hair)
  p.ellipse(-1, hy - 2, 7, 8, hair)
  p.ellipse(2, hy, 5, 7, skin)
  p.ellipse(3, hy + 3, 4, 4, skin)
  p.rect(7, hy, 2, 2, skin)
  // Fringe, and the sideburn in front of the ear
  p.poly([[-6, hy - 6], [1, hy - 10], [7, hy - 7], [8, hy - 3], [3, hy - 4], [0, hy - 1], [-1, hy + 4], [-6, hy + 5]], hair)
  p.rect(-1, hy, 2, 3, mix(skin, INK, 0.15))
  if (style === 'beard') p.poly([[-1, hy + 3], [3, hy + 4], [8, hy + 3], [7, hy + 8], [2, hy + 9], [-1, hy + 6]], hair)
  else {
    p.rect(5, hy + 5, 3, 1, hex('#9a4a44'))
    tint(out, x + 3 * facing, y + hy + 3, hex('#e06a5a'), 0.4)
  }
  if (eyes === 'open') p.rect(5, hy - 1, 1, 2, INK)
  else p.rect(4, hy, 3, 1, INK)
  if (style === 'beanie') {
    const wool = mix(top, hex('#ffffff'), 0.25)
    p.ellipse(0, hy - 7, 7, 4, wool)
    p.rect(-7, hy - 6, 15, 3, mix(wool, INK, 0.25))
  }
  if (who.glasses) {
    p.rect(4, hy - 2, 4, 1, hex('#8a4a3a'))
    p.rect(4, hy + 1, 4, 1, hex('#8a4a3a'))
    p.rect(0, hy - 1, 4, 1, hex('#8a4a3a'))
  }
  if (who.headphones) {
    p.line(-1, hy - 1, -1, hy - 10, 2, PHONES)
    p.ellipse(-1, hy + 1, 3, 4, PHONES)
    p.ellipse(-1, hy + 1, 1, 2, hex('#b9a58e'))
  }
  arm(hand, mix(top, hex('#ffffff'), 0.08))
}

/** Seen from behind, from the seat up. `y` is the seat. `rim` is the light in front of them. */
export const paintBack = (out: Pixels, x: number, y: number, who: Person, { nod = 0, rim = null }: { nod?: number; rim?: Color | null } = {}): void => {
  const { skin, hair, top, style } = who
  const hy = y - 40 + nod
  poly(out, [[x - 13, y + 1], [x - 12, y - 21], [x - 7, y - 28], [x + 8, y - 28], [x + 13, y - 21], [x + 14, y + 1]], top)
  poly(out, [[x - 2, y + 1], [x - 1, y - 24], [x + 2, y - 24], [x + 3, y + 1]], mix(top, INK, 0.16))
  if (rim !== null) {
    line(out, x - 7, y - 28, x - 12, y - 21, 1, mix(top, rim, 0.6))
    line(out, x + 7, y - 28, x + 12, y - 21, 1, mix(top, rim, 0.6))
    rect(out, x - 13, y - 20, 1, 19, mix(top, rim, 0.4))
    rect(out, x + 13, y - 20, 1, 19, mix(top, rim, 0.4))
  }
  rect(out, x - 2, hy + 6, 5, 6, mix(skin, INK, 0.3))
  ellipse(out, x, hy, 6, 7, hair)
  for (const side of [-1, 1]) rect(out, x + side * 7, hy - 1, 1, 4, mix(skin, INK, 0.12))
  if (style === 'bun') disc(out, x, hy - 9, 4, hair)
  if (style === 'long') poly(out, [[x - 8, hy - 2], [x + 9, hy - 2], [x + 10, hy + 18], [x - 9, hy + 18]], hair)
  if (style === 'curly') for (const [dx, dy, r] of [[-6, -3, 5], [6, -3, 5], [0, -7, 6], [-7, 3, 4], [7, 3, 4], [0, 4, 5]] as const) disc(out, x + dx, hy + dy, r, hair)
  if (style === 'beanie') {
    const wool = mix(top, hex('#ffffff'), 0.25)
    ellipse(out, x, hy - 4, 7, 7, wool)
    rect(out, x - 7, hy, 15, 3, mix(wool, INK, 0.25))
    disc(out, x, hy - 13, 2, PHONES)
  }
  if (rim !== null) for (const side of [-1, 1]) rect(out, x + side * 6, hy - 4, 1, 7, mix(hair, rim, 0.45))
  if (who.headphones) {
    for (let a = 0; a <= 20; a++) {
      const r = Math.PI + (a / 20) * Math.PI
      rect(out, x + Math.cos(r) * 8 - 0.5, hy - 1 + Math.sin(r) * 10, 2, 2, PHONES)
    }
    for (const side of [-1, 1]) rect(out, x + side * 8 - 1, hy - 3, 3, 7, PHONES)
  }
}

/** Standing, seen from the front or from behind. `y` is the ground. */
export const paintStanding = (
  out: Pixels,
  x: number,
  y: number,
  who: Figure,
  { back = false, nod = 0, hands, rim = null }: { back?: boolean; nod?: number; hands?: readonly [Point, Point]; rim?: Color | null } = {},
): void => {
  const waist = y - 37
  for (const side of [-1, 1]) {
    rect(out, x + side * 5 - 4, waist, 9, 33, side === -1 ? mix(who.trousers, INK, 0.25) : who.trousers)
    rect(out, x + side * 5 - 4 + (back ? 0 : side), y - 4, 9, 3, who.shoes)
    rect(out, x + side * 5 - 4 + (back ? 0 : side), y - 1, 9, 1, mix(who.shoes, INK, 0.5))
  }
  rect(out, x, waist, 1, 15, mix(who.trousers, INK, 0.4))
  if (back) paintBack(out, x, waist + 2, who, { nod, rim })
  else paintBust(out, x, waist + 1, who, { nod })
  // Arms hang down unless they have something to do
  const rest = [[-15, 24], [15, 24]] as const
  ;(hands ?? rest).forEach(([hx, hy], i) => {
    const side = i === 0 ? -1 : 1
    const sx = x + side * 11
    const sy = waist - 19
    const color = mix(who.top, side === -1 ? INK : hex('#ffffff'), side === -1 ? 0.25 : 0.08)
    const ex = (sx + x + hx) / 2 + side * 3
    const ey = (sy + sy + hy) / 2 + 2
    line(out, sx, sy, ex, ey, 6, color)
    line(out, ex, ey, x + hx, sy + hy - 2, 5, color)
    ellipse(out, x + hx, sy + hy, 2, 2, who.skin)
  })
}

/** A walking silhouette for the background, `tall` pixels high. */
export const paintPasserby = (out: Pixels, x: number, y: number, tall: number, color: Color, way: 1 | -1, t: number): void => {
  const u = tall / 40
  const swing = Math.sin(t * 4.2 + tall) * 4 * u
  const top = y - tall
  line(out, x, y - 17 * u, x + swing, y - 1, Math.max(2, 3 * u), color)
  line(out, x, y - 17 * u, x - swing, y - 1, Math.max(2, 3 * u), mix(color, INK, 0.2))
  poly(out, [[x - 5 * u, y - 15 * u], [x - 5 * u, top + 11 * u], [x - 2 * u, top + 8 * u], [x + 3 * u, top + 8 * u], [x + 5 * u, top + 11 * u], [x + 5 * u, y - 15 * u]], color)
  disc(out, x + way, top + 4 * u, Math.round(3.4 * u), color)
}
