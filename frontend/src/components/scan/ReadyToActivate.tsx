import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../ui'

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif'

/** Símbolo de contacto (ondas NFC). */
const Waves = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M7.5 9.5a3.6 3.6 0 0 1 0 5" /><path d="M11 7a7.4 7.4 0 0 1 0 10" /><path d="M14.5 4.5a11.2 11.2 0 0 1 0 15" />
  </svg>
)

/** Tarjeta 3D flotando con las ondas que salen de ella. */
function HeroCard() {
  return (
    <div className="relative mx-auto h-[210px] w-full max-w-[340px]">
      {/* Ondas NFC (salen hacia la izquierda, una tras otra) */}
      <div className="absolute left-[4%] top-[18%] h-[150px] w-[120px]">
        {[0, 0.5, 1].map((d, i) => (
          <span key={i} className="anim-wave absolute inset-y-0 right-0 rounded-l-full border-y-0 border-l-[7px] border-r-0 border-solid border-[#7aa0ff]/60"
            style={{ '--d': `${d}s`, width: `${60 + i * 30}px`, top: `${-i * 14}px`, bottom: `${-i * 14}px` } as React.CSSProperties} />
        ))}
      </div>
      {/* Tarjeta */}
      <div className="anim-card-tilt absolute right-[6%] top-[14%] h-[132px] w-[210px] rounded-[20px] bg-gradient-to-br from-white to-[#eef1f8] shadow-[0_6px_0_#3b63f6,0_22px_40px_-12px_rgba(47,91,255,.45)] ring-1 ring-white">
        <Waves className="absolute left-5 top-5 size-7 text-[#1f2433]" />
        <img src="/logo-horizontal.png" alt="" className="absolute bottom-5 right-5 h-6 w-auto" />
      </div>
    </div>
  )
}

/**
 * Pantalla al escanear una ClipCard sin activar: llamativa y simple, al estilo iOS.
 * `action` permite poner otro contenido en lugar del botón (p. ej. la activación del vendedor).
 */
export function ReadyToActivate({ publicId, action }: { publicId: string; action?: ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-gradient-to-b from-[#eef2ff] via-[#f5f7ff] to-[#fbfcff]" style={{ fontFamily: FONT }}>
      {/* Formas suaves de fondo */}
      <div className="pointer-events-none absolute -right-24 -top-24 size-[22rem] rounded-full bg-[#dfe6ff]/80 blur-[2px]" />
      <div className="pointer-events-none absolute -right-10 top-48 size-56 rounded-full bg-[#cfdaff]/60 blur-xl" />

      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),20px)]">
        <header className="anim-fade-up flex items-center justify-between pt-3">
          <Logo />
          <span className="flex items-center gap-1.5 rounded-full bg-[#fff1e3] px-3 py-1.5 text-[13px] font-semibold text-[#e2700f]">
            <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-[#ff9a3c] opacity-70" /><span className="relative inline-flex size-2 rounded-full bg-[#ff8a1f]" /></span>
            Sin activar
          </span>
        </header>

        <div className="anim-fade-up mt-4" style={{ '--d': '.08s' } as React.CSSProperties}><HeroCard /></div>

        <section className="anim-fade-up mt-2 flex flex-col items-center rounded-[28px] bg-white/90 px-6 pb-6 pt-7 text-center shadow-[0_1px_2px_rgba(0,0,0,.04),0_24px_50px_-30px_rgba(47,91,255,.35)] ring-1 ring-white backdrop-blur" style={{ '--d': '.16s' } as React.CSSProperties}>
          {/* Con `action` (vendedor) la caja es solo su flujo de activación; sin ella, el mensaje para el cliente. */}
          {!action && <>
            <span className="anim-soft-pulse grid size-[72px] place-items-center rounded-full bg-[#eef2ff] text-[#2f5bff]"><Waves className="size-9" /></span>
            <h1 className="mt-5 text-balance text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-[#0f1424]">Tu tarjeta está lista para comenzar</h1>
            <p className="mt-2.5 text-balance text-[16px] leading-snug text-[#5b6170]">Actívala y elige qué pasa cuando alguien acerque su teléfono.</p>
          </>}

          <div className={`w-full ${action ? 'text-left' : 'mt-6'}`}>
            {action ?? (
              <Link to={`/activar?serie=${encodeURIComponent(publicId)}`}
                className="relative flex h-[56px] w-full items-center justify-center gap-2 overflow-hidden rounded-[18px] bg-gradient-to-b from-[#3f6bff] to-[#2a52f0] text-[17px] font-semibold tracking-[-0.01em] text-white shadow-[0_12px_24px_-10px_rgba(47,91,255,.7),inset_0_1px_0_rgba(255,255,255,.25)] transition-transform duration-150 active:scale-[0.98]">
                <span className="anim-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                <span className="relative">Activar mi ClipCard</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="relative size-5"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </Link>
            )}
          </div>
          {!action && <p className="mt-3.5 flex items-center gap-1.5 text-[14px] text-[#7a7f8c]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-4"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            Solo te tomará unos segundos
          </p>}
        </section>

        <p className="anim-fade-up mt-auto flex items-center justify-center gap-2 pt-8 text-[14px] text-[#7a7f8c]" style={{ '--d': '.24s' } as React.CSSProperties}>
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path fill="#34C759" d="M12 2 4 5v6c0 5 3.4 9.5 8 11 4.6-1.5 8-6 8-11V5l-8-3Z" /><path d="m8.5 12 2.4 2.4 4.6-4.8" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
          Configuración sencilla y segura
        </p>
      </div>
    </div>
  )
}
