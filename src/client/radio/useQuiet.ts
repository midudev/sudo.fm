import { useEffect, useState } from 'react'

const QUIET_AFTER_MS = 4000
const WAKE_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const

/**
 * True once nobody has touched the page for a few seconds. Any input wakes it
 * up, and so does a change of `wakeOn` (a new track shows its name).
 */
export const useQuiet = (enabled: boolean, wakeOn: unknown): boolean => {
  const [quiet, setQuiet] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const wake = () => {
      setQuiet(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setQuiet(true), QUIET_AFTER_MS)
    }
    wake()
    for (const type of WAKE_EVENTS) window.addEventListener(type, wake, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of WAKE_EVENTS) window.removeEventListener(type, wake)
    }
  }, [enabled, wakeOn])

  return enabled && quiet
}
