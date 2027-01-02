/**
 * Streamer / OBS Browser Source overlay (`/obs`).
 *
 * Transparent background, optional animated pixel-art thumbnail, now-playing
 * track + artist, and explicit CC BY 4.0 attribution so streamers stay
 * DMCA-safe while crediting sudo.fm on air.
 *
 * Query params:
 *   ?channel=study|rain|night|beats|ambient
 *   ?scene=0 (hide thumb) or a SceneId (e.g. ?scene=ramen)
 *   ?bg=transparent|dark
 *   ?autoplay=1|0
 */
import { tracks } from 'virtual:catalog'
import { SCENE_IDS, type SceneId } from '../shared/sceneIds.ts'
import { parseAtmosphereParams } from '../shared/share.ts'
import { el } from './lib/dom.ts'
import { t } from './lib/i18n.ts'
import { createRadio } from './player/radio.ts'
import { nextIcon, pauseIcon, playIcon } from './radio/icons.ts'
import { createSceneThumb } from './radio/SceneThumb.ts'
import './styles/app.css'

export const startObsApp = () => {
  const params = new URLSearchParams(window.location.search)
  const parsed = parseAtmosphereParams(params)
  const bg = params.get('bg') === 'transparent' ? 'transparent' : 'dark'
  const showScene = params.get('scene') !== '0'
  const sceneId: SceneId =
    parsed.scene && SCENE_IDS.includes(parsed.scene) ? parsed.scene : 'booth'
  const autoplay = params.get('autoplay') !== '0'

  const radio = createRadio(tracks)
  if (parsed.vibe) radio.setVibe(parsed.vibe)
  if (params.get('live') !== '0') radio.setLive(true, true)
  void radio.init().then(() => {
    if (autoplay) radio.play()
  })

  const titleEl = el('div', { className: 'obs-title' }, t.tuning)
  const subEl = el('div', { className: 'obs-sub' }, 'sudo.fm')
  const creditEl = el('div', { className: 'obs-credit' }, t.obsCredits)

  const playBtn = el(
    'button',
    { type: 'button', className: 'icon-btn obs-play', 'aria-label': t.play, onClick: radio.toggle },
    playIcon(),
  )
  const nextBtn = el(
    'button',
    { type: 'button', className: 'icon-btn', 'aria-label': t.nextTrack, onClick: radio.next },
    nextIcon(),
  )

  const thumb = showScene ? createSceneThumb(sceneId) : null
  if (thumb) thumb.element.className = 'obs-thumb'

  const card = el(
    'div',
    { className: 'obs-card' },
    thumb?.element ?? null,
    el('div', { className: 'obs-meta' }, titleEl, subEl, creditEl),
    playBtn,
    nextBtn,
  )

  const shell = el('div', { className: 'obs-shell', 'data-bg': bg }, card)
  document.getElementById('root')!.replaceChildren(shell)

  radio.state.subscribe(() => {
    const { track, status } = radio.state.get()
    titleEl.textContent = track?.title ?? t.offAir
    subEl.textContent = track?.artist ?? 'sudo.fm'
    creditEl.textContent = track?.license ? `${track.license} · sudo.fm` : t.obsCredits
    const playing = status !== 'paused'
    playBtn.replaceChildren(playing ? pauseIcon() : playIcon())
    playBtn.setAttribute('aria-label', playing ? t.pause : t.play)
  })
}
