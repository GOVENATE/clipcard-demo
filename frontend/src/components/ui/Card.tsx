import type { ReactNode } from 'react'
import { Icon } from './Icon'

export function Card({ children, className = '', title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <div className={`ui-card rounded-2xl border border-line bg-white p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h3 className="text-[17px] font-semibold">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

/** Número con su etiqueta. Con `icon` y `tone` lleva un ícono en cuadro de color; con `onClick` se puede tocar. */
export function StatCard({ label, value, delta, hint, icon, tone = 'bg-primary', onClick }: { label: string; value: ReactNode; delta?: string; hint?: ReactNode; icon?: string; tone?: string; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`ui-card anim-fade-up flex min-w-0 flex-col gap-1 rounded-2xl border border-line bg-white p-4 text-left sm:p-5 ${onClick ? 'press cursor-pointer' : ''}`}>
      <span className="flex items-center gap-2 text-[13px] font-medium text-muted">
        {icon && <span className={`grid size-7 shrink-0 place-items-center rounded-[8px] text-white ${tone}`}><Icon name={icon} size={17} /></span>}
        <span className="truncate">{label}</span>
      </span>
      <span className="mt-1 truncate text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">{value}</span>
      {delta && <span className={`text-xs font-semibold ${delta.startsWith('-') ? 'text-danger' : 'text-green-700'}`}>{delta}</span>}
      {hint && <span className="truncate text-xs text-muted">{hint}</span>}
    </Tag>
  )
}
