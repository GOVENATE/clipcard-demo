import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { Icon } from './Icon'

/** header: barra propia (p. ej. Cancelar · Título · Listo al estilo iOS) en lugar del título con X. */
export function Modal({ open, onClose, title, header, children, width = 560 }: { open: boolean; onClose: () => void; title?: string; header?: ReactNode; children: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  // Va directo al <body> para que ningún contenedor animado lo recorte ni lo deje debajo de la barra inferior.
  return createPortal(
    // En el teléfono sube desde abajo como hoja; en pantallas grandes aparece centrado.
    <div className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div className="modal-panel flex max-h-[94svh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-xl sm:max-h-[90svh] sm:rounded-2xl" style={{ maxWidth: width }} onMouseDown={e => e.stopPropagation()} role="dialog" aria-modal>
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        {header && <div className="shrink-0 border-b border-line">{header}</div>}
        {title && !header && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 pb-3 pt-3 sm:px-6 sm:pt-5">
            <h2 className="text-xl font-bold">{title}</h2>
            <button onClick={onClose} className="press -mr-2 grid size-10 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface hover:text-ink" aria-label="Cerrar"><Icon name="close" /></button>
          </div>
        )}
        <div className={`safe-bottom min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 sm:pb-6 ${title || header ? 'pt-4' : 'pt-3 sm:pt-6'}`}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}

type ConfirmProps = { open: boolean; onClose: () => void; onConfirm: () => void | Promise<void>; title: string; text: string; confirmLabel: string; danger?: boolean; icon?: string; loading?: boolean }

export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel, danger, icon, loading }: ConfirmProps) {
  return (
    <Modal open={open} onClose={onClose} width={440}>
      <div className="flex flex-col gap-4">
        {icon && <div className={`grid size-12 place-items-center rounded-2xl ${danger ? 'bg-red-50 text-danger' : 'bg-primary-soft text-primary'}`}><Icon name={icon} size={24} /></div>}
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-sm text-muted">{text}</p>
        </div>
        <div className="mt-2 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-3">
          <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">Volver</Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm} className="w-full sm:w-auto">{confirmLabel}</Button>
        </div>
      </div>
    </Modal>
  )
}
