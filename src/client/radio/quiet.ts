const QUIET_AFTER_MS = 4000
const WAKE_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const

export interface QuietController {
  setEnabled: (enabled: boolean) => void
  wake: () => void
  dispose: () => void
}

/**
 * Calls `onChange(true)` once nobody has touched the page for a few seconds.
 * Any input wakes it up, and callers can also call `wake()` on track changes.
 */
export const createQuiet = (onChange: (quiet: boolean) => void): QuietController => {
  let enabled = false
  let quiet = false
  let timer: number | undefined

  const setQuiet = (next: boolean) => {
    if (quiet === next) return
    quiet = next
    onChange(next)
  }

  const wake = () => {
    if (!enabled) return
    setQuiet(false)
    window.clearTimeout(timer)
    timer = window.setTimeout(() => setQuiet(true), QUIET_AFTER_MS)
  }

  const attach = () => {
    for (const type of WAKE_EVENTS) window.addEventListener(type, wake, { passive: true })
  }

  const detach = () => {
    window.clearTimeout(timer)
    timer = undefined
    for (const type of WAKE_EVENTS) window.removeEventListener(type, wake)
  }

  const setEnabled = (next: boolean) => {
    if (enabled === next) return
    enabled = next
    if (next) {
      attach()
      wake()
    } else {
      detach()
      setQuiet(false)
    }
  }

  const dispose = () => {
    enabled = false
    detach()
  }

  return { setEnabled, wake, dispose }
}
