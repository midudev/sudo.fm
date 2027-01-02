/**
 * Compact embeddable iframe widget (`/embed`).
 * Lets blogs, docs, Notion pages, and portfolios embed sudo.fm with live
 * pixel-art scenes and lightweight transport controls.
 */
import { tracks } from 'virtual:catalog'
import { SITE_URL } from '../shared/site.ts'
import { el } from './lib/dom.ts'
import { t } from './lib/i18n.ts'
import { createRadio } from './player/radio.ts'
import { nextIcon, pauseIcon, playIcon, prevIcon } from './radio/icons.ts'
import type { Stage } from './radio/stage.ts'
import './styles/app.css'

export const startEmbedApp = ({ stage }: { stage: Stage }) => {
  stage.setWaiting(false)
  const radio = createRadio(tracks)
  void radio.init()

  const titleEl = el('div', { className: 'embed-title' }, t.tuning)
  const subEl = el('div', { className: 'embed-sub' }, 'sudo.fm')

  const prevBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': t.previousTrack, onClick: radio.previous }, prevIcon())
  const playBtn = el('button', { type: 'button', className: 'icon-btn play-btn', 'aria-label': t.play, onClick: radio.toggle }, playIcon())
  const nextBtn = el('button', { type: 'button', className: 'icon-btn', 'aria-label': t.nextTrack, onClick: radio.next }, nextIcon())

  const shell = el(
    'div',
    { className: 'embed-shell' },
    el(
      'div',
      { className: 'embed-top' },
      el('a', { className: 'embed-brand', href: SITE_URL, target: '_blank', rel: 'noreferrer' }, 'sudo.fm'),
      el('a', { className: 'text-btn', href: SITE_URL, target: '_blank', rel: 'noreferrer' }, t.openFullRadio),
    ),
    el(
      'div',
      { className: 'embed-bottom' },
      el('div', { className: 'embed-meta' }, titleEl, subEl),
      el('div', { className: 'embed-controls' }, prevBtn, playBtn, nextBtn),
    ),
  )

  document.getElementById('root')!.replaceChildren(shell)

  const sync = () => {
    const { track, status } = radio.state.get()
    titleEl.textContent = track?.title ?? t.offAir
    subEl.textContent = track?.artist ?? 'sudo.fm'
    const playing = status !== 'paused'
    playBtn.replaceChildren(playing ? pauseIcon() : playIcon())
    playBtn.setAttribute('aria-label', playing ? t.pause : t.play)
  }

  radio.state.subscribe(sync)
  sync()
}
