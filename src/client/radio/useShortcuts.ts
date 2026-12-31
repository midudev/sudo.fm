import { useEffect } from 'react'
import type { Likes } from '../likes.ts'
import type { Radio } from '../player/radio.ts'

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', 'date', 'time', 'datetime-local', 'month', 'week'])

const isTyping = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)
}

/**
 * Space play/pause · ← previous · → next · L like · M mute.
 * Never while typing; arrows are left to sliders; Space/Enter are left to a
 * keyboard-focused button so keyboard users can still activate it.
 */
export const useShortcuts = (radio: Radio, likes: Likes) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      const target = event.target
      if (isTyping(target)) return
      const onSlider = target instanceof HTMLInputElement && target.type === 'range'
      const onKeyboardFocusedButton = target instanceof HTMLButtonElement && target.matches(':focus-visible')

      let handled = true
      switch (event.key) {
        case ' ':
          if (onKeyboardFocusedButton) return
          radio.toggle()
          break
        case 'ArrowRight':
          if (onSlider) return
          radio.next()
          break
        case 'ArrowLeft':
          if (onSlider) return
          radio.previous()
          break
        case 'l':
        case 'L': {
          const track = radio.state.get().track
          if (track) likes.toggle(track.id, () => radio.notify('could not save your like — try again'))
          break
        }
        case 'm':
        case 'M':
          radio.toggleMute()
          break
        default:
          handled = false
      }
      if (handled) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [radio, likes])
}
