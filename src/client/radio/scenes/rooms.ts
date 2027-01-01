/** Floors and walls for the indoor scenes. */
import { clamp, dither, hex, mix, noise, rect, type Color, type Pixels } from './pixels.ts'

/** Boards that sink into the dark as they come towards us. */
export const paintBoards = (p: Pixels, top: number, tones: readonly string[], seed = 9): void => {
  const colors = tones.map(hex)
  const last = colors.length - 1
  for (let y = top; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const k = ((y - top) / (p.h - top)) * (last + 0.6) + (noise(x / 40, Math.floor((y - top) / 7), seed) - 0.5) * 0.7
      p.data[y * p.w + x] = colors[clamp(Math.floor(k + dither(x, y)), 0, last)]!
    }
  }
}

/** Square tiles in perspective, fading into `dark`. `size` is how wide the first row of tiles is. */
export const paintTiles = (p: Pixels, top: number, light: Color, other: Color, dark: Color, size = 24, cx = p.w / 2): void => {
  const horizon = top - 46
  const reach = p.h - top
  for (let y = top; y < p.h; y++) {
    const depth = 46 / (y - horizon)
    const row = Math.floor((1 - depth) * (92 / size))
    const fade = clamp((y - top) / reach)
    for (let x = 0; x < p.w; x++) {
      const column = Math.floor(((x - cx) * depth) / size)
      const color = ((column + row) & 1) === 0 ? light : other
      p.data[y * p.w + x] = mix(color, dark, Math.floor(fade * 9 + dither(x, y)) / 10)
    }
  }
}

/** Bricks over a rectangle; `joint` goes between them. */
export const paintBricks = (p: Pixels, x0: number, y0: number, w: number, h: number, tones: readonly Color[], joint: Color): void => {
  rect(p, x0, y0, w, h, joint)
  for (let row = 0; row * 5 < h; row++) {
    for (let col = -1; col * 11 < w; col++) {
      const x = x0 + col * 11 + (row % 2) * 5
      const from = Math.max(x, x0)
      const to = Math.min(x + 10, x0 + w)
      const tone = tones[Math.floor(noise(col * 3.7, row * 2.9, 5) * tones.length * 0.999)]!
      if (to > from) rect(p, from, y0 + row * 5, to - from, Math.min(4, h - row * 5), tone)
    }
  }
}
