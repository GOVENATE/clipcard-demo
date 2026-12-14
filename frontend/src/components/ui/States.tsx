import { Button } from './Button'
import { Icon } from './Icon'

/** Esqueleto de carga: la forma de una pantalla típica (encabezado, cifras y lista) mientras llegan los datos. */
export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="anim-fade flex flex-col gap-4 py-2" role="status" aria-label={label}>
      <div className="skeleton h-7 w-1/2 max-w-[260px] rounded-full" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-[84px] rounded-2xl" />)}
      </div>
      {[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-16 rounded-2xl" style={{ opacity: 1 - i * 0.18 }} />)}
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function ErrorState({ text, onRetry }: { text?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-red-50 text-danger"><Icon name="cloud_off" size={24} /></div>
      <p className="font-bold">{text ?? 'No pudimos cargar los datos'}</p>
      <p className="text-sm text-muted">Revisa tu conexión e inténtalo de nuevo.</p>
      {onRetry && <Button variant="secondary" size="sm" icon="refresh" className="mt-3" onClick={onRetry}>Reintentar</Button>}
    </div>
  )
}
