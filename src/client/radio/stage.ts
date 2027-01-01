/**
 * Fullscreen pixel-art world.
 *
 * It lives outside the UI, like the audio: the picture shows up as soon as its
 * own file arrives, and the app only tells it what to show.
 *
 * The scene is composed for the exact size of the window, so every art pixel
 * covers the same whole number of device pixels: nothing is cropped, stretched
 * or blurred. It runs at 12 FPS and sleeps in between, stops while the tab is
 * hidden and stays still with reduced motion. `crt` sends the same frame
 * through a WebGL shader.
 *
 * A new scene is laid over the old one and both stay alive while they blend.
 */
import { getScene, type SceneId } from '../../shared/scenes.ts'
import { lang } from '../lib/lang.ts'
import { createCrtRenderer, type CrtRenderer } from './crtRenderer.ts'
import { getSceneFactory, loadScene } from './scenes/index.ts'
import { clamp, createPixels, crossfade, type Pixels, type Scene, type SceneFactory, type Weather } from './scenes/pixels.ts'

interface Layer {
  id: SceneId
  art: Scene
  frame: Pixels
  /** When it started to fade in. */
  since: number
  weather: Weather
}

export interface StageWeather extends Weather {
  /** Extra analog grain for the CRT effect. */
  grain: number
}

export interface StageOptions {
  scene: SceneId
  weather: StageWeather
  crt: boolean
}

export interface Stage {
  show: (scene: SceneId) => void
  /** Changes the weather of the scene that stays: the one leaving keeps its own. */
  setWeather: (weather: StageWeather) => void
  setCrt: (crt: boolean) => void
  /** The place sleeps until the music starts, and then the lights come on. */
  setWaiting: (waiting: boolean) => void
}

const ART_SIZE = 240
const FRAME_MS = 1000 / 12
/** A frame counts as due this early, to be on time for the screen refresh. */
const EARLY_MS = 4
const FADE_MS = 2000
/** Somebody skipping through scenes never stacks more than this. */
const MAX_LAYERS = 4

const ease = (k: number) => k * k * (3 - 2 * k)

/** Draws the scenes inside `host` for as long as the page is open. */
export const createStage = (host: HTMLElement, options: StageOptions): Stage => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let { scene: wanted, weather: current, crt } = options
  let canvas!: HTMLCanvasElement
  let renderer: CrtRenderer | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let layers: Layer[] = []
  let out: Pixels | null = null
  let image: ImageData | null = null
  let bytes = new Uint8Array()
  let paintedAt = 0

  const describe = () => canvas.setAttribute('aria-label', getScene(wanted).subtitle[lang])

  /** A canvas keeps its first context type forever, hence one element per mode. */
  const openCanvas = () => {
    const open = (className: string) => {
      canvas = document.createElement('canvas')
      canvas.className = className
      canvas.setAttribute('role', 'img')
      describe()
    }
    renderer?.dispose()
    open('scene-canvas scene-canvas-crt')
    renderer = crt ? createCrtRenderer(canvas) : null
    if (!renderer) open('scene-canvas')
    // The shader reads the pixels straight from memory; without it they go to a plain canvas.
    ctx = renderer ? null : canvas.getContext('2d')
    image = null
  }

  const createLayer = (id: SceneId, factory: SceneFactory, { w, h }: Pixels, since: number, weather: Weather): Layer => {
    const layer = { id, art: factory(w, h), frame: createPixels(w, h), since, weather }
    layer.art.paint(layer.frame, still ? 4 : performance.now() / 1000, weather)
    return layer
  }

  /** Moves every visible scene forward. */
  const paint = (now: number) => {
    paintedAt = now
    for (const { art, frame, weather } of layers) art.paint(frame, still ? 4 : now / 1000, weather)
  }

  /** Stacks the scenes and sends the result to the screen. */
  const present = (now: number) => {
    if (!out || layers.length === 0) return
    while (layers.length > 1 && now - layers[1]!.since >= FADE_MS) layers.shift()
    layers.forEach(({ frame, since }, i) => {
      if (i === 0) out!.data.set(frame.data)
      else crossfade(out!, frame, ease(clamp((now - since) / FADE_MS)))
    })
    if (image) ctx?.putImageData(image, 0, 0)
    renderer?.render(bytes, out.w, out.h, paintedAt / 1000, current.grain, still)
    // It joins the page with its first picture: an empty WebGL canvas is black.
    if (!canvas.isConnected) host.replaceChildren(canvas)
  }

  const redraw = () => {
    const now = performance.now()
    paint(now)
    present(now)
  }

  const wake = () => {
    requestAnimationFrame(loop)
  }
  const loop = () => {
    // Not the timestamp of the frame: after a nap it can be from before waking up, and the frame would wait for nothing.
    const now = performance.now()
    const due = now - paintedAt >= FRAME_MS - EARLY_MS
    if (due) paint(now)
    // The art keeps its 12 FPS, but a crossfade uses every frame of the screen.
    if (due || layers.length > 1) present(now)
    // Between frames there is nothing to do, so the browser can rest instead of waking up 60 or 120 times per second.
    const rest = layers.length > 1 ? 0 : paintedAt + FRAME_MS - EARLY_MS - performance.now()
    if (rest > EARLY_MS) setTimeout(wake, rest)
    else wake()
  }

  const showWanted = () => {
    if (!out || layers.at(-1)?.id === wanted) return
    const id = wanted
    const factory = getSceneFactory(id)
    if (!factory) {
      // Still on its way: the current scene stays until it arrives, unless somebody picks another one.
      loadScene(id).then(
        () => {
          if (wanted === id) showWanted()
        },
        () => {},
      )
      return
    }
    const first = layers.length === 0
    const layer = createLayer(id, factory, out, 0, current)
    // The clock starts once the scene is built, so the fade never skips its first frames.
    layer.since = performance.now()
    layers = still ? [layer] : [...layers, layer].slice(-MAX_LAYERS)
    if (still) redraw()
    else if (first) {
      // It comes painted from createLayer.
      paintedAt = layer.since
      present(paintedAt)
      wake()
    }
  }

  const resize = () => {
    const dpr = window.devicePixelRatio || 1
    const width = host.clientWidth * dpr
    const height = host.clientHeight * dpr
    if (width === 0 || height === 0) return
    const unit = Math.max(1, Math.round(Math.min(width, height) / ART_SIZE))
    const w = Math.ceil(width / unit)
    const h = Math.ceil(height / unit)
    if (!out || out.w !== w || out.h !== h) {
      const next = createPixels(w, h)
      out = next
      bytes = new Uint8Array(next.data.buffer)
      image = null
      layers = layers.flatMap(({ id, since, weather }) => {
        const factory = getSceneFactory(id)
        return factory ? [createLayer(id, factory, next, since, weather)] : []
      })
    }
    if (renderer) renderer.resize(host.clientWidth, host.clientHeight)
    else {
      if (!image) {
        image = new ImageData(new Uint8ClampedArray(out.data.buffer as ArrayBuffer), w, h)
        canvas.width = w
        canvas.height = h
      }
      canvas.style.width = `${(w * unit) / dpr}px`
      canvas.style.height = `${(h * unit) / dpr}px`
    }
    if (layers.length === 0) showWanted()
    else {
      // Every layer comes painted from createLayer.
      paintedAt = performance.now()
      present(paintedAt)
    }
  }

  openCanvas()
  // It also calls once at the start, as soon as the size is known.
  new ResizeObserver(resize).observe(host)

  return {
    show: (scene) => {
      wanted = scene
      describe()
      showWanted()
    },
    setWeather: (weather) => {
      current = weather
      const top = layers.at(-1)
      // While the next scene is on its way, the top one is already leaving.
      if (top?.id === wanted) top.weather = weather
      if (still) redraw()
    },
    setCrt: (next) => {
      if (next === crt) return
      crt = next
      openCanvas()
      resize()
    },
    setWaiting: (waiting) => {
      host.toggleAttribute('data-waiting', waiting)
    },
  }
}
