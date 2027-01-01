import { useEffect, useRef } from 'react'
import type { SceneId } from '../../shared/scenes.ts'
import { loadScene } from './scenes/index.ts'
import { createPixels, type SceneFactory } from './scenes/pixels.ts'

const WIDTH = 320
const HEIGHT = 200

/** Thumbnails waiting for their turn. One per frame, so the panel opens without a hitch. */
const queue: (() => void)[] = []
let scheduled = 0

const paintNext = () => {
  queue.shift()?.()
  scheduled = queue.length > 0 ? requestAnimationFrame(paintNext) : 0
}

const enqueue = (job: () => void) => {
  queue.push(job)
  if (scheduled === 0) scheduled = requestAnimationFrame(paintNext)
  return () => {
    const at = queue.indexOf(job)
    if (at !== -1) queue.splice(at, 1)
  }
}

/** A still of the real scene, painted once. */
export const SceneThumb = ({ scene }: { scene: SceneId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let cancel = () => {}
    let alive = true
    const paint = (factory: SceneFactory) => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      const frame = createPixels(WIDTH, HEIGHT)
      factory(WIDTH, HEIGHT).paint(frame, 4, { rain: 0, storm: 0 })
      ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.data.buffer), WIDTH, HEIGHT), 0, 0)
    }
    loadScene(scene).then(
      (factory) => {
        if (alive) cancel = enqueue(() => paint(factory))
      },
      () => {},
    )
    return () => {
      alive = false
      cancel()
    }
  }, [scene])

  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className="thumb" aria-hidden="true" />
}
