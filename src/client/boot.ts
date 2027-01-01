/**
 * Runs inside the HTML of the build, before any file arrives. Nothing can
 * preload the scene because it depends on the visit, so this chooses it, asks
 * for its files right away and leaves its colors on the screen meanwhile.
 */
import type { BootScene } from '../shared/sceneBag.ts'
import type { SceneId } from '../shared/scenes.ts'
import { chooseScene } from './radio/chooseScene.ts'

/** vite/site-plugin.ts writes them here. */
declare const BOOT_SCENES: Record<SceneId, BootScene>
declare const BOOT_APP_FILES: string[]

const scenes = BOOT_SCENES
const scene = chooseScene(Object.keys(scenes) as SceneId[])
const { files, glow } = scenes[scene]
const root = document.documentElement

root.dataset.scene = scene
root.style.setProperty('--glow', `linear-gradient(${glow[window.innerHeight > window.innerWidth ? 1 : 0]})`)
// Same priority for everything, so this order is the one that counts: first the picture, then the app.
for (const file of [...files, ...BOOT_APP_FILES]) {
  const link = document.createElement('link')
  link.rel = 'modulepreload'
  link.crossOrigin = ''
  link.href = `/assets/${file}`
  document.head.append(link)
}
