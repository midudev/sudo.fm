import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons.tsx'

export type PanelId = 'music' | 'scene' | 'sounds' | 'focus'

interface Props {
  label: string
  onClose: () => void
  children: ReactNode
}

/** Floats above the dock, whose buttons open it, so playback and volume stay within reach. */
export const Panel = ({ label, onClose, children }: Props) => {
  const ref = useRef<HTMLElement | null>(null)

  // Keyboard focus enters the panel when it opens and goes back when it closes.
  useEffect(() => {
    const opener = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (!ref.current?.contains(target) && !target.closest('.dock')) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <aside className="panel" ref={ref} role="dialog" aria-label={label} tabIndex={-1}>
      <button type="button" className="icon-btn panel-close" onClick={onClose} aria-label="Cerrar">
        <CloseIcon />
      </button>
      <div key={label} className="panel-body">
        {children}
      </div>
    </aside>
  )
}
