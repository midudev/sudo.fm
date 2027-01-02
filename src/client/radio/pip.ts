/**
 * Document Picture-in-Picture floating mini-player.
 * Progressive enhancement for Chromium browsers: floats the live pixel-art
 * scene, track controls, and Pomodoro countdown above the user's IDE.
 */
import { createScope, el } from '../lib/dom.ts'
import { formatTime } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'
import { createStore } from '../lib/store.ts'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'
import type { FocusTimerController } from './FocusTimer.ts'
import { heartIcon, heartOutlineIcon, nextIcon, pauseIcon, playIcon, prevIcon } from './icons.ts'
import type { Stage, StageFrame } from './stage.ts'

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
  readonly window: Window | null
}

const getPipApi = (): DocumentPictureInPictureApi | null => {
  const api = (window as Window & { documentPictureInPicture?: DocumentPictureInPictureApi }).documentPictureInPicture
  return api && typeof api.requestWindow === 'function' ? api : null
}

export const supportsDocumentPip = (): boolean => getPipApi() !== null

const PIP_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden;background:#0d0b18;color:#f6efe2;font:400 13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
.pip{position:relative;width:100%;height:100%;display:flex;flex-direction:column;justify-content:flex-end}
.pip-canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated}
.pip-top{position:absolute;top:10px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;text-shadow:0 1px 4px rgba(0,0,0,.85)}
.pip-brand{font-weight:700;letter-spacing:.02em;font-size:12px}
.pip-timer{padding:2px 6px;background:rgba(13,11,24,.78);font-variant-numeric:tabular-nums;font-size:12px}
.pip-bar{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:linear-gradient(transparent,rgba(9,7,18,.92) 40%)}
.pip-meta{min-width:0;flex:1}
.pip-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pip-artist{font-size:11px;color:#c4b7ab;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pip-controls{display:flex;align-items:center;gap:4px}
button{width:30px;height:30px;display:grid;place-items:center;border:0;background:transparent;color:#f6efe2;cursor:pointer}
button:hover{background:rgba(246,239,226,.14)}
button svg{width:15px;height:15px}
`

export interface PipOptions {
  radio: Radio
  likes: Likes
  stage: Stage
  timer: FocusTimerController
}

export const createPipController = ({ radio, likes, stage, timer }: PipOptions) => {
  const state = createStore({ open: false })
  let pipWindow: Window | null = null
  let cleanup: (() => void) | null = null

  const close = () => {
    cleanup?.()
    cleanup = null
    if (pipWindow && !pipWindow.closed) pipWindow.close()
    pipWindow = null
    state.set({ open: false })
  }

  const open = async () => {
    const api = getPipApi()
    if (!api) return
    if (pipWindow && !pipWindow.closed) {
      close()
      return
    }

    let win: Window
    try {
      win = await api.requestWindow({ width: 360, height: 220 })
    } catch {
      return
    }

    pipWindow = win
    state.set({ open: true })

    const style = win.document.createElement('style')
    style.textContent = PIP_CSS
    win.document.head.appendChild(style)
    win.document.title = 'sudo.fm'

    const canvas = win.document.createElement('canvas')
    canvas.className = 'pip-canvas'
    const ctx = canvas.getContext('2d')
    let img: ImageData | null = null

    const paintFrame = (frame: StageFrame) => {
      if (!ctx) return
      if (canvas.width !== frame.width || canvas.height !== frame.height) {
        canvas.width = frame.width
        canvas.height = frame.height
        img = ctx.createImageData(frame.width, frame.height)
      }
      if (!img) return
      img.data.set(frame.bytes)
      ctx.putImageData(img, 0, 0)
    }

    const titleEl = el('div', { className: 'pip-title' })
    const artistEl = el('div', { className: 'pip-artist' })
    const timerEl = el('span', { className: 'pip-timer' })

    const prevBtn = el('button', { type: 'button', 'aria-label': t.previousTrack, onClick: radio.previous }, prevIcon())
    const playBtn = el('button', { type: 'button', 'aria-label': t.play, onClick: radio.toggle }, playIcon())
    const nextBtn = el('button', { type: 'button', 'aria-label': t.nextTrack, onClick: radio.next }, nextIcon())
    const likeBtn = el(
      'button',
      {
        type: 'button',
        'aria-label': t.favorite,
        onClick: () => {
          const track = radio.state.get().track
          if (track) likes.toggle(track.id)
        },
      },
      heartOutlineIcon(),
    )

    const root = el(
      'div',
      { className: 'pip' },
      canvas,
      el('div', { className: 'pip-top' }, el('span', { className: 'pip-brand' }, 'sudo.fm'), timerEl),
      el(
        'div',
        { className: 'pip-bar' },
        el('div', { className: 'pip-meta' }, titleEl, artistEl),
        el('div', { className: 'pip-controls' }, likeBtn, prevBtn, playBtn, nextBtn),
      ),
    )

    win.document.body.replaceChildren(root)

    const scope = createScope()
    scope.add(stage.onFrame(paintFrame))

    const syncTrack = () => {
      const { track, status } = radio.state.get()
      titleEl.textContent = track?.title ?? t.offAir
      artistEl.textContent = track?.artist ?? 'sudo.fm'
      const playing = status !== 'paused'
      playBtn.replaceChildren(playing ? pauseIcon() : playIcon())
      playBtn.setAttribute('aria-label', playing ? t.pause : t.play)
      const liked = track ? likes.store.get().liked[track.id] === true : false
      likeBtn.replaceChildren(liked ? heartIcon() : heartOutlineIcon())
      likeBtn.setAttribute('aria-pressed', String(liked))
    }

    const syncTimer = () => {
      const { running, remaining } = timer.state.get()
      timerEl.textContent = running ? formatTime(remaining) : ''
      timerEl.style.display = running ? 'inline-block' : 'none'
    }

    scope.add(radio.state.subscribe(syncTrack))
    scope.add(likes.store.subscribe(syncTrack))
    scope.add(timer.state.subscribe(syncTimer))
    syncTrack()
    syncTimer()

    const onClose = () => close()
    win.addEventListener('pagehide', onClose, { once: true })
    cleanup = () => {
      win.removeEventListener('pagehide', onClose)
      scope.dispose()
    }
  }

  return {
    state,
    toggle: () => void (state.get().open ? close() : open()),
    close,
    dispose: close,
  }
}
