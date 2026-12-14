import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Hoja que sube desde abajo (estilo iOS). Se cierra tocando el fondo, con Esc o arrastrando el asa hacia abajo.
 * Bloquea el scroll de la página mientras está abierta.
 */
/** panelClassName: fondo y color de la hoja (por defecto blanca), p. ej. para el menú en modo oscuro. */
export function Sheet({ open, onClose, title, children, panelClassName = 'bg-white' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; panelClassName?: string }) {
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<number | null>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  const end = () => { if (drag > 90) onClose(); setDrag(0); setDragging(false); start.current = null }
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal>
      <div className="anim-fade absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`anim-sheet absolute inset-x-0 bottom-0 max-h-[88svh] overflow-y-auto rounded-t-[28px] ${panelClassName} shadow-[0_-20px_50px_-20px_rgba(15,23,42,.35)] safe-bottom`}
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: !dragging ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none' }}>
        <div className={`sticky top-0 z-10 px-5 pb-2 pt-2.5 backdrop-blur ${panelClassName}`}
          onPointerDown={e => { start.current = e.clientY; setDragging(true); (e.target as HTMLElement).setPointerCapture?.(e.pointerId) }}
          onPointerMove={e => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)) }}
          onPointerUp={end} onPointerCancel={end}>
          <div className="mx-auto mb-2 h-1.5 w-10 cursor-grab rounded-full bg-line" />
          {title && <h2 className="text-lg font-bold">{title}</h2>}
        </div>
        <div className="px-5 pb-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
