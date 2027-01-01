import type { Messages } from '../../shared/messages.ts'

export const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "1 minute 23 seconds" for screen readers. */
export const spokenTime = (seconds: number, units: Pick<Messages, 'minutes' | 'seconds'>): string => {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  return [...(m > 0 ? [units.minutes(m)] : []), units.seconds(s % 60)].join(' ')
}

export const formatTag = (tag: string): string => tag.replace(/-/g, ' ')
