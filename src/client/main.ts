/**
 * Entry point. It only draws the scene, so the place is there while the rest of
 * the app (already preloaded from the HTML) arrives.
 */
import { createStage } from './radio/stage.ts'
import { isCrtOn, resolveSceneRain, resolveVisitScene } from './radio/visitScene.ts'
import './styles/global.css'

const scene = resolveVisitScene()
const rain = resolveSceneRain(scene)
const stage = createStage(document.getElementById('scene')!, {
  scene,
  weather: { rain, storm: 0, grain: 0 },
  crt: isCrtOn(),
})
// The build leaves it in the HTML, so the first picture already has the logo.
const brand = document.querySelector<HTMLElement>('.brand')
if (brand) stage.setSign('logo', brand, brand.textContent)

const { startApp } = await import('./app.ts')
startApp({ stage, scene, rain })
