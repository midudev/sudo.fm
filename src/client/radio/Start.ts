import { createScope, el } from '../lib/dom.ts'
import { t } from '../lib/i18n.ts'
import type { Radio } from '../player/radio.ts'
import { playIcon } from './icons.ts'

const createDefaultHint = () => [
  el('span', { className: 'start-keys' }, t.clickOrPress, el('kbd', { className: 'key' }, t.spaceKey)),
  el('span', { className: 'start-touch' }, t.tapScreen),
]

/** Browsers stay silent until somebody asks for sound, so the first screen asks for that one gesture. */
export const mountStart = (radio: Radio, existing?: HTMLButtonElement | null) => {
  const scope = createScope()

  let button: HTMLButtonElement
  let hint: HTMLSpanElement

  if (existing) {
    button = existing
    hint = existing.querySelector<HTMLSpanElement>('.start-hint')!
  } else {
    hint = el('span', { className: 'start-hint' }, ...createDefaultHint())
    button = el(
      'button',
      { type: 'button', className: 'start', 'aria-keyshortcuts': 'Space' },
      el(
        'span',
        { className: 'start-call' },
        el('span', { className: 'start-title' }, playIcon(), t.listen),
        hint,
      ),
    )
  }

  scope.on(button, 'click', () => {
    void radio.play()
  })

  scope.watch(
    radio.state,
    (s) => s.track === null,
    (disabled) => {
      button.disabled = disabled
    },
  )

  let showingNotice = false
  scope.watch(
    radio.state,
    (s) => s.notice,
    (notice) => {
      if (notice !== null) {
        showingNotice = true
        hint.textContent = notice
      } else if (showingNotice) {
        showingNotice = false
        hint.replaceChildren(...createDefaultHint())
      }
    },
  )

  return { element: button, dispose: scope.dispose }
}
