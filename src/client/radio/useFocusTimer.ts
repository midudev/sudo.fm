import { useCallback, useEffect, useState } from 'react'

export interface FocusTimerState {
  minutes: number
  /** Seconds left. */
  remaining: number
  running: boolean
  select: (minutes: number) => void
  toggle: () => void
  reset: () => void
}

/** Countdown based on the clock, so throttled background tabs stay on time. */
export const useFocusTimer = (onComplete: () => void): FocusTimerState => {
  const [minutes, setMinutes] = useState(25)
  const [remaining, setRemaining] = useState(25 * 60)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const running = endsAt !== null

  useEffect(() => {
    if (endsAt === null) return
    const id = window.setInterval(() => {
      const left = Math.ceil((endsAt - Date.now()) / 1000)
      if (left > 0) {
        setRemaining(left)
        return
      }
      setEndsAt(null)
      setRemaining(minutes * 60)
      onComplete()
    }, 500)
    return () => window.clearInterval(id)
  }, [endsAt, minutes, onComplete])

  const select = useCallback((next: number) => {
    setMinutes(next)
    setRemaining(next * 60)
    setEndsAt(null)
  }, [])

  const toggle = () => setEndsAt(running ? null : Date.now() + remaining * 1000)
  const reset = () => select(minutes)

  return { minutes, remaining, running, select, toggle, reset }
}
