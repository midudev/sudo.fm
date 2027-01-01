import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'
import { describe, expect, test } from 'bun:test'
import { SCENES, type SceneId } from '../../../shared/scenes.ts'
import type { SceneCheckResult } from '../../../../test/sceneWorker.ts'
import { createPixels, crossfade, hex, lightning, mix } from './pixels.ts'

const WORKER_URL = new URL('../../../../test/sceneWorker.ts', import.meta.url)

// Heaviest scenes first (longest-processing-time scheduling) so no slow scene becomes a late straggler.
const HEAVIEST_FIRST: readonly SceneId[] = ['greenhouse', 'sailboat', 'servers', 'venice', 'jungle', 'cowork', 'lisbon', 'wizard', 'cinema', 'onsen']

const orderedSceneIds = (): SceneId[] => {
  const seen = new Set<SceneId>()
  const ordered: SceneId[] = []
  for (const id of HEAVIEST_FIRST) {
    if (SCENES.some((s) => s.id === id)) {
      seen.add(id)
      ordered.push(id)
    }
  }
  for (const { id } of SCENES) {
    if (!seen.has(id)) ordered.push(id)
  }
  return ordered
}

const runSceneChecks = async (): Promise<Map<SceneId, SceneCheckResult>> => {
  const queue = orderedSceneIds()
  const workerCount = Math.min(queue.length, Math.max(1, availableParallelism()))
  const results = new Map<SceneId, SceneCheckResult>()
  let cursor = 0

  await Promise.all(
    Array.from(
      { length: workerCount },
      () =>
        new Promise<void>((resolve, reject) => {
          const worker = new Worker(WORKER_URL)
          const next = () => {
            if (cursor < queue.length) {
              worker.postMessage(queue[cursor++]!)
            } else {
              worker.postMessage(null)
              void worker.terminate()
              resolve()
            }
          }
          worker.on('message', (result: SceneCheckResult) => {
            results.set(result.id, result)
            next()
          })
          worker.once('error', (error) => {
            void worker.terminate()
            reject(error)
          })
          next()
        }),
    ),
  )

  return results
}

const RESULTS = await runSceneChecks()

const brightness = (color: number) =>
  ((color & 255) * 0.299 + ((color >> 8) & 255) * 0.587 + ((color >> 16) & 255) * 0.114) / 255

describe('pixel scenes', () => {
  for (const { id } of SCENES) {
    test(`${id} fills every pixel at any window shape`, () => {
      expect(RESULTS.get(id)!.holes).toBe(0)
    })

    test(`${id} is deterministic and never jumps between frames`, () => {
      const result = RESULTS.get(id)!
      expect(result.deterministic).toBe(true)
      expect(result.moved).toBeLessThan(0.01)
    })
  }

  test('packs and mixes colors', () => {
    expect(hex('#102030')).toBe(0xff302010)
    expect(mix(hex('#000000'), hex('#ffffff'), 0)).toBe(hex('#000000'))
    expect(mix(hex('#000000'), hex('#ffffff'), 1)).toBe(hex('#ffffff'))
  })

  test('crossfades from one scene to the other without popping', () => {
    const out = createPixels(8, 8)
    const next = createPixels(8, 8)
    next.data.fill(hex('#ffffff'))
    const at = (progress: number) => {
      out.data.fill(hex('#000000'))
      crossfade(out, next, progress)
      return Array.from(out.data, brightness)
    }
    let before = at(0)
    expect(before.every((level) => level === 0)).toBe(true)
    // At 60 FPS for two seconds no pixel moves more than a small step
    let minDiff = Infinity
    let maxDiff = -Infinity
    for (let i = 1; i <= 120; i++) {
      const current = at(i / 120)
      for (let p = 0; p < current.length; p++) {
        const diff = current[p]! - before[p]!
        if (diff < minDiff) minDiff = diff
        if (diff > maxDiff) maxDiff = diff
      }
      before = current
    }
    expect(minDiff).toBeGreaterThanOrEqual(0)
    expect(maxDiff).toBeLessThan(0.03)
    expect(before.every((level) => level === 1)).toBe(true)
  })

  test('lightning only shows with a storm and stays rare', () => {
    expect(lightning(0.3, 0)).toBe(0)
    expect(lightning(0.3, 1)).toBeGreaterThan(0)
    expect(lightning(10, 1)).toBe(0)
  })
})
