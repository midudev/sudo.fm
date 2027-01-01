export const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "1 minuto 23 segundos" for screen readers. */
export const spokenTime = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const parts = []
  if (m > 0) parts.push(`${m} minuto${m === 1 ? '' : 's'}`)
  parts.push(`${s % 60} segundo${s % 60 === 1 ? '' : 's'}`)
  return parts.join(' ')
}

export const formatTag = (tag: string): string => tag.replace(/-/g, ' ')
