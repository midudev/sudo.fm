/** People seen from the front, from the waist up. */
import { disc, dot, hex, mix, rect, tint, type Color, type Pixels } from './pixels.ts'
import { ellipse, poly } from './shapes.ts'

const INK = hex('#241820')
const HEADPHONES = hex('#f3e6cf')
const SCREEN = hex('#a9d8f2')

export interface Person {
  skin: Color
  hair: Color
  top: Color
  style: 'bun' | 'beard' | 'curly' | 'long' | 'beanie'
  headphones?: boolean
  glasses?: boolean
}

interface Pose {
  /** Pixels the head drops. */
  nod?: number
  /** `down` is for reading. */
  eyes?: 'open' | 'closed' | 'down'
  /** A screen in front lights the chin. */
  screen?: boolean
}

/** Height of the face above the baseline. */
const FACE = 36

export const paintBust = (out: Pixels, x: number, y: number, person: Person, { nod = 0, eyes = 'open', screen = false }: Pose) => {
  const { skin, hair, top, style } = person
  const hy = y - FACE + nod
  const shade = mix(top, INK, 0.35)

  // Hair behind the head
  if (style === 'bun') {
    disc(out, x + 1, hy - 11, 4, hair)
    ellipse(out, x, hy - 1, 8, 9, hair)
  } else if (style === 'curly') {
    for (const [dx, dy, r] of [[-6, -4, 5], [6, -4, 5], [0, -8, 6], [-8, 1, 4], [8, 1, 4], [-4, -9, 4], [5, -9, 4]] as const) disc(out, x + dx, hy + dy, r, hair)
  } else if (style === 'long') {
    ellipse(out, x, hy - 1, 9, 10, hair)
    rect(out, x - 9, hy, 19, 15, hair)
  } else ellipse(out, x, hy - 2, 7, 8, hair)

  // Neck and shoulders
  rect(out, x - 2, hy + 6, 5, 6, mix(skin, INK, 0.25))
  poly(out, [[x - 13, y + 2], [x - 12, y - 19], [x - 7, y - 25], [x + 8, y - 25], [x + 13, y - 19], [x + 14, y + 2]], top)
  poly(out, [[x - 13, y + 2], [x - 12, y - 19], [x - 9, y - 22], [x - 8, y + 2]], shade)
  rect(out, x - 3, y - 25, 7, 2, shade)

  ellipse(out, x, hy, 6, 7, skin)
  if (style === 'bun' || style === 'long') {
    poly(out, [[x - 7, hy - 1], [x - 6, hy - 7], [x, hy - 9], [x + 7, hy - 6], [x + 7, hy], [x + 4, hy - 4], [x - 1, hy - 5], [x - 5, hy - 3]], hair)
  }
  if (style === 'long') {
    rect(out, x - 8, hy - 2, 2, 14, hair)
    rect(out, x + 7, hy - 2, 2, 14, hair)
  }
  if (style === 'curly') ellipse(out, x, hy - 7, 6, 2, hair)
  if (style === 'beard' || style === 'beanie') {
    poly(out, [[x - 7, hy - 1], [x - 6, hy - 7], [x, hy - 9], [x + 7, hy - 7], [x + 7, hy - 1], [x + 5, hy - 4], [x - 5, hy - 4]], hair)
  }
  if (style === 'beanie') {
    const wool = mix(top, hex('#ffffff'), 0.25)
    ellipse(out, x, hy - 7, 7, 5, wool)
    rect(out, x - 7, hy - 6, 15, 3, mix(wool, INK, 0.25))
    disc(out, x, hy - 13, 2, hex('#f3e6cf'))
  }
  if (style === 'beard') {
    rect(out, x - 6, hy + 2, 2, 3, hair)
    rect(out, x + 5, hy + 2, 2, 3, hair)
    ellipse(out, x, hy + 6, 5, 2, hair)
    rect(out, x - 1, hy + 4, 3, 1, mix(skin, hex('#8a3f3a'), 0.5))
  } else {
    rect(out, x - 1, hy + 4, eyes === 'closed' ? 2 : 3, 1, hex('#9a4a44'))
    tint(out, x - 4, hy + 2, hex('#e06a5a'), 0.4)
    tint(out, x + 4, hy + 2, hex('#e06a5a'), 0.4)
  }

  for (const dx of [-3, 2]) {
    if (eyes === 'closed') rect(out, x + dx - (dx < 0 ? 1 : 0), hy + 1, 3, 1, INK)
    else if (eyes === 'down') rect(out, x + dx, hy + 1, 2, 1, INK)
    else rect(out, x + dx, hy, 2, 2, INK)
  }
  if (person.glasses) {
    // Light round frames: dark ones look like a frown at this size
    const frame = mix(skin, hex('#a8603c'), 0.55)
    for (const dx of [-5, 1]) {
      rect(out, x + dx + 1, hy - 2, 3, 1, frame)
      rect(out, x + dx + 1, hy + 3, 3, 1, frame)
      rect(out, x + dx, hy - 1, 1, 4, frame)
      rect(out, x + dx + 4, hy - 1, 1, 4, frame)
    }
    dot(out, x, hy, frame)
  }
  if (person.headphones) {
    // From the front: the band over the top and a cup on each ear
    for (let a = 0; a <= 20; a++) {
      const r = Math.PI + (a / 20) * Math.PI
      rect(out, x + Math.cos(r) * 8 - 0.5, hy - 1 + Math.sin(r) * 10, 2, 2, HEADPHONES)
    }
    for (const side of [-1, 1]) {
      rect(out, x + side * 8 - 1, hy - 2, 3, 6, HEADPHONES)
      rect(out, x + side * 7, hy - 1, 1, 4, hex('#b9a58e'))
    }
  }
  if (screen) for (let dy = 5; dy < 8; dy++) for (let dx = -4; dx <= 4; dx++) tint(out, x + dx, hy + dy, SCREEN, 0.04 * (dy - 3))
}
