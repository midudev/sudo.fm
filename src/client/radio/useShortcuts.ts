import { useEffect } from 'react'
import type { Likes } from '../likes.ts'
import type { Ambience } from '../player/ambience.ts'
import type { Radio } from '../player/radio.ts'

const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
])

const isTyping = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)
}

interface ExtraActions {
  ambience: Ambience
  cycleScene: () => void
  toggleCrt: () => void
  toggleTracks: () => void
}

/**
 * Space play/pause · ← previous · → next · ↑ ↓ volume · ⇧↓ lowest volume · ⇧↑ back from it · L like · M mute
 * R rain · C cafe · F fireplace · V vinyl · S scene · E CRT · T tracklist.
 */
export const useShortcuts = (radio: Radio, likes: Likes, extra: ExtraActions) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      // Holding a key only makes sense for the volume.
      if (event.repeat && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      const target = event.target
      if (isTyping(target)) return
      const onSlider = target instanceof HTMLInputElement && target.type === 'range'
      const pressable =
        target instanceof HTMLButtonElement || (target instanceof HTMLInputElement && target.type === 'checkbox')
      const onKeyboardFocusedButton = pressable && target.matches(':focus-visible')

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
        case 'ArrowUp':
          if (event.shiftKey) {
            radio.restoreVolume()
            break
          }
          if (onSlider) return
          radio.nudgeVolume(0.05)
          break
        case 'ArrowDown':
          if (event.shiftKey) {
            radio.minimizeVolume()
            break
          }
          if (onSlider) return
          radio.nudgeVolume(-0.05)
          break
        case 'l':
        case 'L': {
          const track = radio.state.get().track
          if (track) likes.toggle(track.id)
          break
        }
        case 'm':
        case 'M':
          radio.toggleMute()
          break
        case 'r':
        case 'R':
          extra.ambience.toggle('rain')
          break
        case 'c':
        case 'C':
          extra.ambience.toggle('cafe')
          break
        case 'v':
        case 'V':
          extra.ambience.toggle('vinyl')
          break
        case 'f':
        case 'F':
          extra.ambience.toggle('fire')
          break
        case 's':
        case 'S':
          extra.cycleScene()
          break
        case 'e':
        case 'E':
          extra.toggleCrt()
          break
        case 't':
        case 'T':
          extra.toggleTracks()
          break
        default:
          handled = false
      }
      if (handled) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [radio, likes, extra])
}
