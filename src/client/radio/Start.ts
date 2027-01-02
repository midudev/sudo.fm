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

  // The pointer is a lantern (light.ts), so the title casts its shadow to the other side. The styles say how far.
  const title = button.querySelector<HTMLElement>('.start-title')!
  let shadowFrame = 0
  let pendingX = 0
  let pendingY = 0
  scope.on(button, 'pointermove', ({ clientX, clientY }) => {
    pendingX = clientX
    pendingY = clientY
    if (shadowFrame !== 0) return
    shadowFrame = requestAnimationFrame(() => {
      shadowFrame = 0
      title.style.setProperty('--shadow-x', (1 - (2 * pendingX) / window.innerWidth).toFixed(3))
      title.style.setProperty('--shadow-y', (1 - (2 * pendingY) / window.innerHeight).toFixed(3))
    })
  })
  scope.add(() => {
    if (shadowFrame !== 0) cancelAnimationFrame(shadowFrame)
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
