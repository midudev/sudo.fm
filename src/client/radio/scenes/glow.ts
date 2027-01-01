/**
 * The colors of a scene from top to bottom, for the gradient that stands in for
 * it while its file arrives. Only the build uses this (vite/site-plugin.ts).
 */
import type { GlowModule, SceneGlow } from '../../../shared/sceneBag.ts'
import { SCENE_IDS, type SceneId } from '../../../shared/scenes.ts'
import { loadScene } from './index.ts'
import { createPixels, type Pixels } from './pixels.ts'

const STOPS = 6
/** One wide and one tall, because a scene adapts to the shape of the window. */
const SHAPES = [
  [384, 240],
  [240, 480],
] as const

/** Average red, green and blue of `STOPS` horizontal bands. */
const bandColors = ({ w, h, data }: Pixels): number[][] =>
  Array.from({ length: STOPS }, (_, band) => {
    const from = Math.floor((band * h) / STOPS) * w
    const to = Math.floor(((band + 1) * h) / STOPS) * w
    const sum = [0, 0, 0]
    for (let i = from; i < to; i++) {
      const pixel = data[i]!
      sum[0]! += pixel & 255
      sum[1]! += (pixel >> 8) & 255
      sum[2]! += (pixel >> 16) & 255
    }
    return sum.map((total) => total / (to - from))
  })

/** `#rgb` is enough for something this blurry, and it goes in the HTML for every scene. */
const toCss = (bands: number[][]): string =>
  bands.map((color) => `#${color.map((v) => Math.round(v / 17).toString(16)).join('')}`).join()

const glowOf = async (id: SceneId): Promise<SceneGlow> => {
  const factory = await loadScene(id)
  const [wide, tall] = SHAPES.map(([w, h]) => {
    const frame = createPixels(w, h)
    factory(w, h).paint(frame, 4, { rain: 0, storm: 0 })
    return toCss(bandColors(frame))
  })
  return [wide!, tall!]
}

export const glows: GlowModule['glows'] = await Promise.all(
  SCENE_IDS.map(async (id): Promise<[SceneId, SceneGlow]> => [id, await glowOf(id)]),
)
