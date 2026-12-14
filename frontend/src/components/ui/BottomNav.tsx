import { NavLink, useLocation } from 'react-router-dom'
import { Icon } from './Icon'

export type NavTab = { label: string; icon: string; to: string; end?: boolean }

/**
 * Barra de pestañas fija abajo (solo en teléfono y tablet). La pestaña activa se rellena y salta un poco;
 * `onMore` agrega un botón "Más" para las secciones que no caben.
 */
export function BottomNav({ tabs, onMore, moreActive }: { tabs: NavTab[]; onMore?: () => void; moreActive?: boolean }) {
  const { pathname } = useLocation()
  const cols = tabs.length + (onMore ? 1 : 0)
  return (
    <nav aria-label="Navegación" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/85 pt-1.5 backdrop-blur-xl backdrop-saturate-150 lg:hidden">
      <div className="mx-auto grid max-w-xl px-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {tabs.map(t => {
          const active = t.end ? pathname === t.to : pathname === t.to || pathname.startsWith(t.to + '/')
          return (
            <NavLink key={t.to} to={t.to} end={t.end} className="press flex flex-col items-center gap-0.5 py-1" aria-current={active ? 'page' : undefined}>
              <span className={`grid h-8 w-14 place-items-center rounded-full transition-all duration-300 ${active ? 'bg-primary-soft text-primary' : 'text-muted'}`}>
                <Icon name={t.icon} size={22} fill={active} className={active ? 'anim-tab' : ''} />
              </span>
              <span className={`max-w-full truncate text-[11px] ${active ? 'font-semibold text-primary' : 'font-medium text-muted'}`}>{t.label}</span>
            </NavLink>
          )
        })}
        {onMore && (
          <button type="button" onClick={onMore} data-tour="mas" className="press flex cursor-pointer flex-col items-center gap-0.5 py-1">
            <span className={`grid h-8 w-14 place-items-center rounded-full transition-all duration-300 ${moreActive ? 'bg-primary-soft text-primary' : 'text-muted'}`}><Icon name="menu" size={22} /></span>
            <span className={`text-[11px] ${moreActive ? 'font-semibold text-primary' : 'font-medium text-muted'}`}>Más</span>
          </button>
        )}
      </div>
    </nav>
  )
}
