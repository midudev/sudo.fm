/** Filled shapes on top of the framebuffer. All edges are hard: this is pixel art. */
import { dot, rect, type Color, type Pixels } from './pixels.ts'

export const ellipse = (p: Pixels, cx: number, cy: number, rx: number, ry: number, color: Color): void => {
  const reach = Math.ceil(ry)
  for (let dy = -reach; dy <= reach; dy++) {
    const k = 1 - (dy / (ry + 0.3)) ** 2
    if (k <= 0) continue
    const half = Math.round(rx * Math.sqrt(k))
    rect(p, Math.round(cx) - half, Math.round(cy) + dy, half * 2 + 1, 1, color)
  }
}

export type Point = readonly [x: number, y: number]

/** Even-odd polygon fill, sampled at pixel centers. */
export const poly = (p: Pixels, points: readonly Point[], color: Color): void => {
  const ys = points.map(([, y]) => y)
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const cuts: number[] = []
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length]!
      const at = y + 0.5
      if (y0 <= at !== y1 <= at) cuts.push(x0 + ((at - y0) / (y1 - y0)) * (x1 - x0))
    })
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const from = Math.round(cuts[i]!)
      rect(p, from, y, Math.max(1, Math.round(cuts[i + 1]!) - from), 1, color)
    }
  }
}

/** A stroke with round ends. */
export const line = (p: Pixels, x0: number, y0: number, x1: number, y1: number, thick: number, color: Color): void => {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps
    const y = y0 + ((y1 - y0) * i) / steps
    if (thick <= 1) dot(p, x, y, color)
    else if (thick <= 3) rect(p, x - thick / 2, y - thick / 2, thick, thick, color)
    else ellipse(p, x, y, thick / 2 - 0.5, thick / 2 - 0.5, color)
  }
}

/** Paints `colorAt(u, v)` over a box of `scale`-sized units around a point; null leaves the pixel alone. */
export const stamp = (
  p: Pixels,
  cx: number,
  cy: number,
  scale: number,
  [left, top, right, bottom]: readonly [number, number, number, number],
  colorAt: (u: number, v: number) => Color | null,
): void => {
  for (let y = Math.floor(top * scale); y <= bottom * scale; y++) {
    for (let x = Math.floor(left * scale); x <= right * scale; x++) {
      const color = colorAt(x / scale, y / scale)
      if (color !== null) dot(p, cx + x, cy + y, color)
    }
  }
}

export const inEllipse = (u: number, v: number, cx: number, cy: number, rx: number, ry: number): boolean =>
  ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1
