import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="flex flex-col gap-1">
        {back && (
          <Link to={back.to} className="press -ml-1 mb-1 flex min-h-9 items-center gap-1 self-start rounded-full px-1 text-[14px] font-semibold text-muted hover:text-ink">
            <Icon name="arrow_back" size={16} />{back.label}
          </Link>
        )}
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h1>
        {subtitle && <p className="text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:gap-3 [&>button]:max-sm:flex-1">{actions}</div>}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder, className = '' }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={`flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-3 transition-shadow focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15 sm:h-10 ${className}`}>
      <Icon name="search" size={18} className="text-muted" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
    </label>
  )
}

export function Select({ value, onChange, options, className = '' }: { value: string; onChange: (v: string) => void; options: string[]; className?: string }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={`h-11 min-w-0 max-w-full cursor-pointer truncate rounded-xl sm:h-10 border border-line bg-white px-3 text-sm font-medium outline-none focus:border-primary ${className}`}>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  )
}
