/**
 * Entry point. Draws the scene immediately for the radio (or boots lightweight
 * OBS overlay, embed widget, or dev scene sandbox modes).
 */
import { createStage } from './radio/stage.ts'
import { isCrtOn, resolveSceneRain, resolveVisitScene } from './radio/visitScene.ts'
import './styles/global.css'

const mode =
  document.documentElement.dataset.mode ??
  (window.location.pathname === '/obs'
    ? 'obs'
    : window.location.pathname === '/embed'
      ? 'embed'
      : window.location.pathname === '/dev/scenes'
        ? 'dev-scenes'
        : 'radio')

if (mode === 'obs') {
  document.documentElement.dataset.mode = 'obs'
  document.getElementById('scene')?.remove()
  const { startObsApp } = await import('./obsApp.ts')
  startObsApp()
} else if (mode === 'dev-scenes') {
  document.getElementById('scene')?.remove()
  const { startDevScenes } = await import('./devScenes.ts')
  startDevScenes()
} else {
  const scene = resolveVisitScene()
  const rain = resolveSceneRain(scene)
  const stageEl = document.getElementById('scene')!
  if (mode === 'embed') stageEl.removeAttribute('data-waiting')
  const stage = createStage(stageEl, {
    scene,
    weather: { rain, storm: 0, grain: 0 },
    crt: isCrtOn(),
  })

  if (mode === 'embed') {
    const { startEmbedApp } = await import('./embedApp.ts')
    startEmbedApp({ stage })
  } else {
    // The build leaves it in the HTML, so the first picture already has the logo.
    const brand = document.querySelector<HTMLElement>('.brand')
    if (brand) stage.setSign('logo', brand, brand.textContent)

    const { startApp } = await import('./app.ts')
    startApp({ stage, scene, rain })
  }
}
