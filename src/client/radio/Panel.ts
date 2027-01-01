import { appendChildren, createScope, el, setTip, type Child, type Cleanup } from '../lib/dom.ts'
import { t } from '../lib/i18n.ts'
import { closeIcon } from './icons.ts'

export type PanelId = 'music' | 'scene' | 'sounds' | 'focus'

export interface PanelHandle {
  element: HTMLElement
  setContent: (label: string, nodes: readonly Child[], cleanup?: Cleanup) => void
  focus: () => void
  dispose: () => void
}

/** Floats above the dock, whose buttons open it, so playback and volume stay within reach. */
export const createPanel = (label: string, onClose: () => void): PanelHandle => {
  const scope = createScope()
  let contentCleanup: Cleanup | undefined
  let opener: Element | null = null

  let body = el('div', { className: 'panel-body' })
  const closeButton = el(
    'button',
    {
      type: 'button',
      className: 'icon-btn panel-close',
      'aria-label': t.close,
      onClick: onClose,
    },
    closeIcon(),
  )
  setTip(closeButton, t.close, 'Esc')
  const aside = el(
    'aside',
    {
      className: 'panel',
      role: 'dialog',
      'aria-label': label,
      tabIndex: -1,
    },
    closeButton,
    body,
  )

  scope.on(document, 'pointerdown', (event) => {
    const target = event.target
    if (target instanceof Element && !aside.contains(target) && !target.closest('.dock')) onClose()
  })

  scope.on(window, 'keydown', (event) => {
    if (event.key === 'Escape') onClose()
  })

  const setContent = (nextLabel: string, nodes: readonly Child[], cleanup?: Cleanup) => {
    contentCleanup?.()
    contentCleanup = cleanup
    aside.setAttribute('aria-label', nextLabel)
    // A fresh body resets scroll when switching between tabs.
    const nextBody = el('div', { className: 'panel-body' })
    appendChildren(nextBody, nodes)
    body.replaceWith(nextBody)
    body = nextBody
  }

  // Keyboard focus enters the panel when it opens and goes back when it closes.
  const focus = () => {
    opener = document.activeElement
    aside.focus({ preventScroll: true })
  }

  const dispose = () => {
    contentCleanup?.()
    contentCleanup = undefined
    scope.dispose()
    aside.remove()
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
  }

  return { element: aside, setContent, focus, dispose }
}
