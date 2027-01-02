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
 * Until the music starts the place is in the dark (see light.ts).
 *
 * A new scene is laid over the old one and both stay alive while they blend.
 */
import type { SceneId } from '../../shared/sceneIds.ts'
import { COUNTER_FONT, createCaption, LOGO_FONT, paintCaption, type Caption, type Font } from './captions.ts'
import { createCrtRenderer, type CrtRenderer } from './crtRenderer.ts'
import { createLight } from './light.ts'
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

type SignId = 'logo' | 'online'

/** A caption in the picture, behind the element of the page that says the same. */
interface Sign {
  element: HTMLElement
  text: string
  caption: Caption
  level: number
  shown: boolean
  /** Cached pixel coordinates, recomputed only on layout changes instead of every frame. */
  x: number
  y: number
  dirty: boolean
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

export interface StageFrame {
  readonly width: number
  readonly height: number
  readonly bytes: Uint8Array
}

export interface Stage {
  show: (scene: SceneId) => void
  /** Updates the accessible description of the canvas once scene metadata is loaded. */
  setLabel: (label: string) => void
  /** Changes the weather of the scene that stays: the one leaving keeps its own. */
  setWeather: (weather: StageWeather) => void
  setCrt: (crt: boolean) => void
  /** The place sleeps until the music starts, and then the lights come on. */
  setWaiting: (waiting: boolean) => void
  /** The sleeping place lights up around the pointer. `null` when it leaves. */
  point: (at: { clientX: number; clientY: number } | null) => void
  /** Draws `text` in the picture, right behind this element of the page. Without text it fades out. */
  setSign: (id: SignId, element: HTMLElement, text: string | null) => void
  /** Nobody is touching anything: the captions step back. */
  setQuiet: (quiet: boolean) => void
  /** Returns a copy of the latest pixel buffer (used by postcards and mini-player). */
  snapshot: () => StageFrame | null
  /** Subscribes to rendered pixel frames (for live PiP mirroring). */
  onFrame: (listener: (frame: StageFrame) => void) => () => void
}

const ART_SIZE = 240
const FRAME_MS = 1000 / 12
/** A frame counts as due this early, to be on time for the screen refresh. */
const EARLY_MS = 4
const FADE_MS = 2000
/** Somebody skipping through scenes never stacks more than this. */
const MAX_LAYERS = 4
/** The light and the captions never jump after a slow frame, and the light comes out of its rest with a short step. */
const MAX_STEP_MS = 100
const LIGHT_FIRST_MS = 16
/** Each one hangs from its corner, and the logo is the one that stands out. */
const SIGNS: Record<SignId, { font: Font; side: 'left' | 'right'; strength: number; spot: 0 | 1 }> = {
  logo: { font: LOGO_FONT, side: 'left', strength: 1, spot: 0 },
  online: { font: COUNTER_FONT, side: 'right', strength: 0.75, spot: 1 },
}
/** What is left of the captions when nobody touches anything, and how long a whole fade takes. */
const QUIET_SIGNS = 0.35
const SIGN_OUT_MS = 2000
const SIGN_IN_MS = 700
/** The lamp of the counter: one slow beat, and how far down it goes. */
const LAMP_MS = 2800
const LAMP_LOW = 0.35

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
  let presentedAt = 0
  let nap: ReturnType<typeof setTimeout> | undefined
  let quiet = false
  let ariaLabel = ''
  let hostWidth = 1
  let hostHeight = 1
  const signs = new Map<SignId, Sign>()
  const frameListeners = new Set<(frame: StageFrame) => void>()
  const light = createLight(host.hasAttribute('data-waiting'))

  const describe = () => {
    if (ariaLabel) canvas.setAttribute('aria-label', ariaLabel)
  }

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
    renderer = crt
      ? createCrtRenderer(canvas, () => {
          if (!crt) return
          openCanvas()
          resize()
        })
      : null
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

  /** From a point of the window to the picture behind it, from 0 to 1. */
  const locate = (clientX: number, clientY: number) => {
    const x = clientX / hostWidth
    const y = clientY / hostHeight
    return renderer ? renderer.locate(x, y) : { x, y }
  }

  /** The element is as big as the caption that the picture draws behind it. */
  const fitSign = (sign: Sign) => {
    sign.dirty = true
    if (!out) return
    sign.element.style.width = `${(sign.caption.width / out.w) * hostWidth}px`
    sign.element.style.height = `${(sign.caption.height / out.h) * hostHeight}px`
  }

  /**
   * Over the dark: the channel is on the air before the lights are. Positions
   * are measured once per layout change so animation frames never force reflow.
   */
  const drawSigns = (picture: Pixels, elapsed: number) => {
    const beat = still ? 1 : LAMP_LOW + (1 - LAMP_LOW) * (0.5 + 0.5 * Math.cos((paintedAt / LAMP_MS) * 2 * Math.PI))
    for (const [id, sign] of signs) {
      const { side, strength, spot } = SIGNS[id]
      const goal = !sign.shown ? 0 : quiet ? QUIET_SIGNS : 1
      sign.level = goal > sign.level ? Math.min(goal, sign.level + elapsed / SIGN_IN_MS) : Math.max(goal, sign.level - elapsed / SIGN_OUT_MS)
      if (sign.level === 0) continue
      const { width, height } = sign.caption
      if (sign.dirty) {
        const rect = sign.element.getBoundingClientRect()
        const corner = locate(rect[side], rect.top)
        sign.x = Math.round(corner.x * picture.w) - (side === 'right' ? width : 0)
        sign.y = Math.round(corner.y * picture.h)
        sign.dirty = false
        renderer?.focus(spot, (sign.x + width / 2) / picture.w, (sign.y + height / 2) / picture.h, width / picture.w, (height * 2) / picture.h)
      }
      paintCaption(picture, sign.caption, sign.x, sign.y, sign.level * strength, beat)
    }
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
    const elapsed = still ? Infinity : Math.min(now - presentedAt, MAX_STEP_MS)
    light.move(still || light.moving ? elapsed : Math.min(elapsed, LIGHT_FIRST_MS), out.w, out.h)
    light.paint(out)
    drawSigns(out, elapsed)
    presentedAt = now
    if (image) ctx?.putImageData(image, 0, 0)
    renderer?.render(bytes, out.w, out.h, paintedAt / 1000, current.grain, still)
    if (frameListeners.size > 0) {
      const frame: StageFrame = { width: out.w, height: out.h, bytes }
      for (const listener of frameListeners) listener(frame)
    }
    // It joins the page with its first picture: an empty WebGL canvas is black.
    if (!canvas.isConnected) host.replaceChildren(canvas)
  }

  const redraw = () => {
    const now = performance.now()
    paint(now)
    present(now)
  }

  const wake = () => {
    nap = undefined
    requestAnimationFrame(loop)
  }
  /** Something moves before the next frame of the art is due. */
  const rouse = () => {
    if (nap === undefined) return
    clearTimeout(nap)
    wake()
  }
  const loop = () => {
    // Not the timestamp of the frame: after a nap it can be from before waking up, and the frame would wait for nothing.
    const now = performance.now()
    const due = now - paintedAt >= FRAME_MS - EARLY_MS
    if (due) paint(now)
    // The art keeps its 12 FPS, but a crossfade and the light use every frame of the screen.
    if (due || layers.length > 1 || light.moving) present(now)
    // Between frames there is nothing to do, so the browser can rest instead of waking up 60 or 120 times per second.
    const rest = layers.length > 1 || light.moving ? 0 : paintedAt + FRAME_MS - EARLY_MS - performance.now()
    if (rest > EARLY_MS) nap = setTimeout(wake, rest)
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
    const cssWidth = host.clientWidth
    const cssHeight = host.clientHeight
    const width = cssWidth * dpr
    const height = cssHeight * dpr
    if (width === 0 || height === 0) return
    hostWidth = cssWidth
    hostHeight = cssHeight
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
    if (renderer) renderer.resize(cssWidth, cssHeight)
    else {
      if (!image) {
        image = new ImageData(new Uint8ClampedArray(out.data.buffer as ArrayBuffer), w, h)
        canvas.width = w
        canvas.height = h
      }
      canvas.style.width = `${(w * unit) / dpr}px`
      canvas.style.height = `${(h * unit) / dpr}px`
    }
    signs.forEach(fitSign)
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
      showWanted()
    },
    setLabel: (label) => {
      ariaLabel = label
      describe()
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
      light.setWaiting(waiting)
      if (still) redraw()
      else rouse()
    },
    point: (at) => {
      if (still) return
      light.aim(at && locate(at.clientX, at.clientY))
      rouse()
    },
    setSign: (id, element, text) => {
      const known = signs.get(id)
      // Without text, what it said stays there while it fades out.
      const said = text ?? known?.text
      if (said === undefined) return
      const sign: Sign = {
        element,
        text: said,
        caption: known?.text === said ? known.caption : createCaption(said, SIGNS[id].font),
        level: known?.level ?? 0,
        shown: text !== null,
        x: known?.x ?? 0,
        y: known?.y ?? 0,
        dirty: true,
      }
      signs.set(id, sign)
      fitSign(sign)
      if (still) redraw()
    },
    setQuiet: (next) => {
      quiet = next
      if (still) redraw()
    },
    snapshot: () => {
      if (!out || bytes.length === 0) return null
      return { width: out.w, height: out.h, bytes: new Uint8Array(bytes) }
    },
    onFrame: (listener) => {
      frameListeners.add(listener)
      if (out && bytes.length > 0) listener({ width: out.w, height: out.h, bytes })
      return () => {
        frameListeners.delete(listener)
      }
    },
  }
}
