import type { CSSProperties } from 'react'
import { Icon } from '../ui'

const COLORS = ['#ff6b4a', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899']

/** Confeti que sale desde el centro del sello nuevo. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        const d = 46 + (i % 3) * 14
        return <span key={i} className="anim-confetti absolute size-1.5 rounded-[2px]"
          style={{ background: COLORS[i % COLORS.length], '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d}px`, '--r': `${i * 47}deg`, '--d': '.32s' } as CSSProperties} />
      })}
    </span>
  )
}

/** Giro fijo de cada sello (−12° a 12°), para que se vean puestos a mano como sellos de goma. */
const tilt = (i: number) => ((i * 37) % 25) - 12

/**
 * Planilla de sellos. Cada sello lleno es un sello de goma del color del nivel (`accent`), con anillo punteado y un poco girado;
 * los vacíos llevan su número y el último es la casilla del premio. `fresh` = índice (o índices) del sello recién puesto: cae con onda y confeti.
 * `empty` es la clase del espacio vacío para cada tema (claro, oscuro o el del negocio).
 */
export function StampGrid({ stamps, goal, fresh, accent = '#ff6b4a', empty = 'border-line text-muted', size = 20, icon = 'local_cafe' }:
  { stamps: number; goal: number; fresh?: number | number[] | null; accent?: string; empty?: string; size?: number; icon?: string }) {
  const isFresh = (i: number) => (Array.isArray(fresh) ? fresh.includes(i) : fresh === i)
  return (
    <div className="grid grid-cols-5 gap-2.5">
      {Array.from({ length: goal }, (_, i) => {
        const on = i < stamps
        const prize = i === goal - 1
        const isNew = isFresh(i)
        const delay = Array.isArray(fresh) ? `${fresh.indexOf(i) * 0.35}s` : '0s'
        return (
          <div key={i} className="relative aspect-square">
            {isNew && <span aria-hidden className="anim-stamp-ring absolute inset-0 rounded-full border-2" style={{ borderColor: accent, '--d': '.3s', animationDelay: delay } as CSSProperties} />}
            {on ? (
              <div className={`grid size-full place-items-center rounded-full text-white shadow-[0_2px_6px_rgba(0,0,0,.18)] ${isNew ? 'anim-stamp' : ''}`}
                style={{ background: `radial-gradient(circle at 32% 28%, color-mix(in srgb, ${accent} 70%, white), ${accent} 60%, color-mix(in srgb, ${accent} 80%, black))`, rotate: `${tilt(i)}deg`, animationDelay: delay }}>
                <span className="grid size-[82%] place-items-center rounded-full border-[1.5px] border-dashed border-white/70">
                  <Icon name={prize ? 'redeem' : icon} size={size} fill />
                </span>
              </div>
            ) : prize ? (
              <div className="grid size-full place-items-center rounded-full border-2 border-dashed" style={{ borderColor: accent, color: accent, background: `color-mix(in srgb, ${accent} 10%, transparent)` }}>
                <Icon name="redeem" size={size} />
              </div>
            ) : (
              <div className={`grid size-full place-items-center rounded-full border-2 border-dashed text-[13px] font-semibold opacity-70 ${empty}`}>{i + 1}</div>
            )}
            {isNew && <Burst />}
          </div>
        )
      })}
    </div>
  )
}
