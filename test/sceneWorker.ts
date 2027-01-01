import { parentPort } from 'node:worker_threads'
import type { SceneId } from '../src/shared/scenes.ts'
import { loadScene } from '../src/client/radio/scenes/index.ts'
import { createPixels, type Scene } from '../src/client/radio/scenes/pixels.ts'

export interface SceneCheckResult {
  id: SceneId
  holes: number
  deterministic: boolean
  moved: number
}

const SIZES = [
  [427, 233],
  [234, 506],
  [573, 240],
  [320, 200],
] as const

const DRY = { rain: 0, storm: 0 }
const STORM = { rain: 1, storm: 1 }

const countHoles = (data: Uint32Array): number => {
  let holes = 0
  for (let i = 0; i < data.length; i++) {
    if (data[i]! >>> 24 !== 255) holes++
  }
  return holes
}

const brightness = (color: number) =>
  ((color & 255) * 0.299 + ((color >> 8) & 255) * 0.587 + ((color >> 16) & 255) * 0.114) / 255

const buffers = SIZES.map(([w, h]) => createPixels(w, h))
const frameA = createPixels(320, 200)
const frameB = createPixels(320, 200)
const bytesA = new Uint8Array(frameA.data.buffer)
const bytesB = new Uint8Array(frameB.data.buffer)

const checkScene = async (id: SceneId): Promise<SceneCheckResult> => {
  const factory = await loadScene(id)
  let holes = 0
  let thumbScene!: Scene

  for (let i = 0; i < SIZES.length; i++) {
    const [w, h] = SIZES[i]!
    const out = buffers[i]!
    const scene = factory(w, h)
    if (w === 320 && h === 200) thumbScene = scene

    out.data.fill(0)
    scene.paint(out, 19.3, DRY)
    holes += countHoles(out.data)

    out.data.fill(0)
    scene.paint(out, 19.3, STORM)
    holes += countHoles(out.data)
  }

  thumbScene.paint(frameA, 7, DRY)
  factory(320, 200).paint(frameB, 7, DRY)
  const deterministic = Buffer.compare(bytesA, bytesB) === 0

  thumbScene.paint(frameB, 7 + 1 / 12, DRY)
  let delta = 0
  const a = frameA.data
  const b = frameB.data
  for (let i = 0; i < a.length; i++) {
    const ca = a[i]!
    const cb = b[i]!
    if (ca !== cb) delta += Math.abs(brightness(ca) - brightness(cb))
  }

  return { id, holes, deterministic, moved: delta / a.length }
}

// Dynamic work queue: each worker pulls the next scene as soon as it finishes one.
parentPort!.on('message', async (id: SceneId | null) => {
  if (id === null) {
    parentPort!.close()
    return
  }
  parentPort!.postMessage(await checkScene(id))
})
