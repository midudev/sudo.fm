/** For animals that come in several sizes: shapes measured in units of `scale` pixels. */
import { rect, type Color, type Pixels } from './pixels.ts'
import { ellipse, line, poly, type Point } from './shapes.ts'

/** Draws from a point on the ground, facing either way. `lean` tips everything forward as it goes up. */
export const scaledPen = (p: Pixels, x: number, y: number, scale: number, facing: 1 | -1, lean = 0) => {
  const px = (u: number, v: number) => x + (u - v * lean) * scale * facing
  const py = (v: number) => y + v * scale
  return {
    poly: (points: readonly Point[], color: Color) => poly(p, points.map(([u, v]) => [px(u, v), py(v)] as const), color),
    line: (x0: number, y0: number, x1: number, y1: number, thick: number, color: Color) =>
      line(p, px(x0, y0), py(y0), px(x1, y1), py(y1), Math.max(1, Math.round(thick * scale)), color),
    ellipse: (u: number, v: number, rx: number, ry: number, color: Color) => ellipse(p, px(u, v), py(v), rx * scale, ry * scale, color),
    dot: (u: number, v: number, w: number, h: number, color: Color) => {
      const width = Math.max(1, Math.round(w * scale))
      rect(p, facing === 1 ? px(u, v) : px(u, v) - width + 1, py(v), width, Math.max(1, Math.round(h * scale)), color)
    },
  }
}
