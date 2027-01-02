/**
 * Runs inside the HTML of the build, before any file arrives. Nothing can
 * preload the scene because it depends on the visit, so this chooses it, asks
 * for its files right away and leaves its colors on the screen meanwhile.
 */
import type { BootScene } from '../shared/sceneBag.ts'
import type { SceneId } from '../shared/sceneIds.ts'
import { readChannel, TRACK_PARAM } from '../shared/site.ts'
import { chooseScene } from './radio/chooseScene.ts'

/** vite/site-plugin.ts writes them here. */
declare const BOOT_CHUNKS: string[]
declare const BOOT_SCENES: Record<SceneId, BootScene>
declare const BOOT_APP_FILES: number[]
declare const BOOT_AUDIO_ORIGIN: string

const scenes = BOOT_SCENES
const scene = chooseScene(Object.keys(scenes) as SceneId[])
const { files, glow } = scenes[scene]
const root = document.documentElement

root.dataset.scene = scene
root.style.setProperty('--glow', `linear-gradient(${glow[window.innerHeight > window.innerWidth ? 1 : 0]})`)

// If the visitor clicked a channel or track link, warm the cross-origin audio connection immediately.
const params = new URLSearchParams(window.location.search)
if (BOOT_AUDIO_ORIGIN && (readChannel(params) !== null || params.has(TRACK_PARAM))) {
  const preconnect = document.createElement('link')
  preconnect.rel = 'preconnect'
  preconnect.crossOrigin = 'anonymous'
  preconnect.href = BOOT_AUDIO_ORIGIN
  document.head.append(preconnect)
}

// Same priority for everything, so this order is the one that counts: first the picture, then the app.
for (const idx of [...files, ...BOOT_APP_FILES]) {
  const link = document.createElement('link')
  link.rel = 'modulepreload'
  link.crossOrigin = ''
  link.href = `/assets/${BOOT_CHUNKS[idx]}`
  document.head.append(link)
}
