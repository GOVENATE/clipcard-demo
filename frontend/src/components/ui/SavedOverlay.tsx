import { useEffect } from 'react'
import { Icon } from './Icon'

/** Confirmación a pantalla completa ("¡Listo!") con una palomita animada; al terminar llama a `onDone` (p. ej. volver al panel). */
export function SavedOverlay({ title, text, onDone, ms = 1400 }: { title: string; text?: string; onDone: () => void; ms?: number }) {
  useEffect(() => { navigator.vibrate?.(60); const t = setTimeout(onDone, ms); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-white/90 backdrop-blur-md">
      <div className="flex flex-col items-center gap-3 px-6 text-center">
        <div className="relative">
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/40" />
          <div className="anim-pop relative grid size-24 place-items-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30"><Icon name="check" size={56} /></div>
        </div>
        <h2 className="anim-fade-up text-2xl font-bold" style={{ '--d': '0.15s' } as React.CSSProperties}>{title}</h2>
        {text && <p className="anim-fade-up text-muted" style={{ '--d': '0.25s' } as React.CSSProperties}>{text}</p>}
      </div>
    </div>
  )
}
