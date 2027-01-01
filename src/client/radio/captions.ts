/**
 * The captions of the channel: its logo and how many people are watching. They
 * are part of the picture, like on TV: the CRT bends them, draws its scanlines
 * and makes them glow. The text of the page stays on top, see-through, so it
 * can still be clicked and read aloud.
 */
import { hex, tint, type Pixels } from './scenes/pixels.ts'

/** Only what the captions say. Every glyph is as tall as the others and as wide as it needs. */
export const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  ' ': ['..', '..', '..', '..', '..', '..'],
  // A lamp that beats.
  '•': ['..', '..', '..', '**', '**', '..'],
  '.': ['.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '.#', '#.'],
  '0': ['.##.', '#..#', '#..#', '#..#', '#..#', '.##.'],
  '1': ['.#.', '##.', '.#.', '.#.', '.#.', '###'],
  '2': ['.##.', '#..#', '...#', '..#.', '.#..', '####'],
  '3': ['###.', '...#', '.##.', '...#', '...#', '###.'],
  '4': ['#..#', '#..#', '#..#', '####', '...#', '...#'],
  '5': ['####', '#...', '###.', '...#', '...#', '###.'],
  '6': ['.##.', '#...', '###.', '#..#', '#..#', '.##.'],
  '7': ['####', '...#', '..#.', '..#.', '.#..', '.#..'],
  '8': ['.##.', '#..#', '.##.', '#..#', '#..#', '.##.'],
  '9': ['.##.', '#..#', '#..#', '.###', '...#', '.##.'],
  d: ['...#', '...#', '.###', '#..#', '#..#', '.###'],
  e: ['....', '....', '.##.', '####', '#...', '.###'],
  f: ['.##', '.#.', '###', '.#.', '.#.', '.#.'],
  i: ['#', '.', '#', '#', '#', '#'],
  l: ['#', '#', '#', '#', '#', '#'],
  m: ['.....', '.....', '####.', '#.#.#', '#.#.#', '#.#.#'],
  n: ['....', '....', '###.', '#..#', '#..#', '#..#'],
  o: ['....', '....', '.##.', '#..#', '#..#', '.##.'],
  s: ['....', '....', '.###', '##..', '..##', '###.'],
  u: ['....', '....', '#..#', '#..#', '#..#', '.###'],
}

const INK = hex('#f6efe2')
const SHADE = hex('#090712')
/** The outline keeps it readable over snow and bright skies. In the dark nobody sees it. */
const SHADE_LEVEL = 0.6

export const CAPTION_HEIGHT = 6

type Cells = readonly (readonly [x: number, y: number])[]

export interface Caption {
  width: number
  ink: Cells
  lamp: Cells
  shade: Cells
}

/** A character without a glyph is left out. */
export const createCaption = (text: string): Caption => {
  const glyphs = [...text].flatMap((char) => (GLYPHS[char] ? [GLYPHS[char]] : []))
  const rows = Array.from({ length: CAPTION_HEIGHT }, (_, y) => glyphs.map((glyph) => glyph[y]!).join('.'))
  const width = rows[0]!.length
  const at = (x: number, y: number) => rows[y]?.[x] ?? '.'
  const around = [-1, 0, 1]
  const find = (matches: (x: number, y: number) => boolean): Cells => {
    const cells: [number, number][] = []
    for (let y = -1; y <= CAPTION_HEIGHT; y++) for (let x = -1; x <= width; x++) if (matches(x, y)) cells.push([x, y])
    return cells
  }
  return {
    width,
    ink: find((x, y) => at(x, y) === '#'),
    lamp: find((x, y) => at(x, y) === '*'),
    shade: find((x, y) => at(x, y) === '.' && around.some((dy) => around.some((dx) => at(x + dx, y + dy) !== '.'))),
  }
}

/** `level` and `lamp` go from 0 (gone) to 1 (solid). */
export const paintCaption = (out: Pixels, caption: Caption, left: number, top: number, level: number, lamp = 1): void => {
  for (const [x, y] of caption.shade) tint(out, left + x, top + y, SHADE, level * SHADE_LEVEL)
  for (const [x, y] of caption.ink) tint(out, left + x, top + y, INK, level)
  for (const [x, y] of caption.lamp) tint(out, left + x, top + y, INK, level * lamp)
}
