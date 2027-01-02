import type { SceneId } from '../../shared/sceneIds.ts'
import { el } from '../lib/dom.ts'
import { loadScene } from './scenes/index.ts'
import { createPixels, type SceneFactory } from './scenes/pixels.ts'

const WIDTH = 320
const HEIGHT = 200

/** Painted thumbnails stay cached in memory so reopening the scene picker costs 0 ms. */
const thumbCache = new Map<SceneId, ImageData>()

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

export interface SceneThumbOptions {
  /** Wait until the thumbnail enters the viewport before fetching its scene chunk. */
  lazy?: boolean
}

/** A still of the real scene, painted once and cached across panel opens. */
export const createSceneThumb = (scene: SceneId, { lazy = false }: SceneThumbOptions = {}) => {
  const canvas = el('canvas', { width: WIDTH, height: HEIGHT, className: 'thumb', 'aria-hidden': true })
  let cancel = () => {}
  let observer: IntersectionObserver | null = null
  let alive = true
  let started = false

  const drawCached = (image: ImageData) => {
    const ctx = canvas.getContext('2d')
    if (ctx) ctx.putImageData(image, 0, 0)
  }

  const paint = (factory: SceneFactory) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let image = thumbCache.get(scene)
    if (!image) {
      const frame = createPixels(WIDTH, HEIGHT)
      factory(WIDTH, HEIGHT).paint(frame, 4, { rain: 0, storm: 0 })
      image = new ImageData(new Uint8ClampedArray(frame.data.buffer), WIDTH, HEIGHT)
      thumbCache.set(scene, image)
    }
    ctx.putImageData(image, 0, 0)
  }

  const start = () => {
    if (started || !alive) return
    started = true
    const cached = thumbCache.get(scene)
    if (cached) {
      drawCached(cached)
      return
    }
    loadScene(scene).then(
      (factory) => {
        if (alive) cancel = enqueue(() => paint(factory))
      },
      () => {},
    )
  }

  if (lazy && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer?.disconnect()
        observer = null
        start()
      },
      { rootMargin: '200px' },
    )
    observer.observe(canvas)
  } else {
    start()
  }

  return {
    element: canvas,
    dispose: () => {
      alive = false
      observer?.disconnect()
      observer = null
      cancel()
    },
  }
}
