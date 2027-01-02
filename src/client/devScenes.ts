/**
 * Dev-only Scene Sandbox (`/dev/scenes`).
 * Lets community contributors preview any pixel-art scene with live FPS,
 * rain/storm sliders, CRT toggle, and aspect-ratio presets (16:9, 9:16, 1:1).
 */
import { SCENES, type SceneId } from '../shared/scenes.ts'
import { el } from './lib/dom.ts'
import { createStage } from './radio/stage.ts'
import './styles/app.css'

export const startDevScenes = () => {
  const params = new URLSearchParams(window.location.search)
  let sceneId: SceneId = (SCENES.find((s) => s.id === params.get('scene'))?.id ?? SCENES[0]!.id) as SceneId
  let rain = 0
  let storm = 0
  let crt = false

  const frameBox = el('div', {
    className: 'dev-stage-box',
    style: {
      position: 'relative',
      width: 'min(960px, 90vw)',
      aspectRatio: '16 / 9',
      overflow: 'hidden',
      border: '1px solid #5b4f80',
    },
  })
  const fpsEl = el('span', { style: { fontVariantNumeric: 'tabular-nums' } }, '12.0 FPS')

  const stage = createStage(frameBox, {
    scene: sceneId,
    weather: { rain, storm, grain: 0 },
    crt,
  })
  stage.setWaiting(false)

  let frames = 0
  let lastMark = performance.now()
  stage.onFrame(() => {
    frames++
    const now = performance.now()
    if (now - lastMark >= 1000) {
      fpsEl.textContent = `${((frames * 1000) / (now - lastMark)).toFixed(1)} FPS`
      frames = 0
      lastMark = now
    }
  })

  const select = el(
    'select',
    {
      style: {
        background: '#161326',
        color: '#f6efe2',
        border: '1px solid #5b4f80',
        padding: '6px 10px',
        font: 'inherit',
      },
      onChange: (event) => {
        sceneId = (event.currentTarget as HTMLSelectElement).value as SceneId
        stage.show(sceneId)
      },
    },
    ...SCENES.map((scene) => el('option', { value: scene.id }, `${scene.id} — ${scene.label.en}`)),
  )
  select.value = sceneId

  const rainSlider = el('input', {
    type: 'range',
    min: 0,
    max: 100,
    value: 0,
    onInput: (e) => {
      rain = Number((e.currentTarget as HTMLInputElement).value) / 100
      stage.setWeather({ rain, storm, grain: 0 })
    },
  })

  const stormSlider = el('input', {
    type: 'range',
    min: 0,
    max: 100,
    value: 0,
    onInput: (e) => {
      storm = Number((e.currentTarget as HTMLInputElement).value) / 100
      stage.setWeather({ rain, storm, grain: 0 })
    },
  })

  const crtCheck = el('input', {
    type: 'checkbox',
    checked: crt,
    onChange: () => {
      crt = crtCheck.checked
      stage.setCrt(crt)
    },
  })

  const setRatio = (ratio: string, maxW: string) => {
    frameBox.style.aspectRatio = ratio
    frameBox.style.width = maxW
  }

  const toolbar = el(
    'div',
    {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '14px',
        padding: '12px 16px',
        background: '#161326',
        borderBottom: '1px solid #5b4f80',
        width: '100%',
      },
    },
    el('strong', null, 'sudo.fm Scene Sandbox'),
    select,
    el('label', null, 'Rain ', rainSlider),
    el('label', null, 'Storm ', stormSlider),
    el('label', null, crtCheck, ' CRT'),
    el('button', { type: 'button', className: 'text-btn', onClick: () => setRatio('16 / 9', 'min(960px, 90vw)') }, '16:9'),
    el('button', { type: 'button', className: 'text-btn', onClick: () => setRatio('9 / 16', 'min(360px, 80vw)') }, '9:16'),
    el('button', { type: 'button', className: 'text-btn', onClick: () => setRatio('1 / 1', 'min(560px, 85vw)') }, '1:1'),
    fpsEl,
  )

  const page = el(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '20px',
        width: '100%',
        height: '100%',
        overflow: 'auto',
        background: '#0d0b18',
        paddingBottom: '24px',
      },
    },
    toolbar,
    frameBox,
  )

  document.getElementById('root')!.replaceChildren(page)
}
