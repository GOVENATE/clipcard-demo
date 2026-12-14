import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BottomNav, Icon, Logo, Sheet } from '../components/ui'
import { whatsappLink } from '../api/app'
import { useAuth } from '../auth/useAuth'
import { SecurityKeyPrompt } from '../components/SecurityKeyPrompt'
import { GuidedTour } from '../components/tour/GuidedTour'
import { CLIENT_STEPS } from '../components/tour/steps'
import { CLIENT_TOUR_EVENT } from '../components/tour/clientTour'

// "Programar" no va en las pestañas: se entra desde el botón del inicio.
// En escritorio caben todas; en el teléfono van 4 abajo y el resto en "Más".
const nav: [string, string, string][] = [['Inicio', 'home', '/app'], ['Mi página', 'web', '/app/pagina'], ['Menú', 'restaurant_menu', '/app/menu'], ['Lealtad', 'loyalty', '/app/lealtad'], ['Opiniones', 'reviews', '/app/opiniones'], ['Tarjetas', 'credit_card', '/app/tarjetas']]
const TABS = ['/app', '/app/pagina', '/app/lealtad', '/app/opiniones']
const MORE: [string, string, string, string][] = [
  ['Menú', 'restaurant_menu', '/app/menu', 'Platillos, fotos y precios'],
  ['Tarjetas', 'credit_card', '/app/tarjetas', 'Tus ClipCards y placas'],
  ['Programar ClipCard', 'add_circle', '/app/programar', 'Activa una tarjeta nueva'],
  ['Ajustes', 'settings', '/app/ajustes', 'Cuenta, suscripción y pagos'],
  ['Seguridad', 'shield', '/app/seguridad', 'Clave de seguridad'],
]

// Portal del cliente (estilo Apple): barra translúcida, pestañas tipo control segmentado de iOS
// y cada pantalla entra con un desvanecido suave.
export function ClientLayout() {
  const { user, logout, tourSeen } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [openedAt, setOpenedAt] = useState(pathname)
  const [tour, setTour] = useState(false)
  const [more, setMore] = useState(false)
  const moreActive = MORE.some(([, , to]) => pathname === to || pathname.startsWith(to + '/'))
  const go = (to: string) => { setMore(false); navigate(to) }
  useEffect(() => { const open = () => setTour(true); window.addEventListener(CLIENT_TOUR_EVENT, open); return () => window.removeEventListener(CLIENT_TOUR_EVENT, open) }, [])
  // El menú de la inicial se cierra con cualquier movimiento: tocar fuera, hacer scroll, cambiar de pantalla o Esc.
  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(false)
    const outside = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('scroll', close, { passive: true, capture: true })
    window.addEventListener('touchmove', close, { passive: true })
    window.addEventListener('resize', close)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('scroll', close, { capture: true })
      window.removeEventListener('touchmove', close)
      window.removeEventListener('resize', close)
      document.removeEventListener('keydown', key)
    }
  }, [menu])
  // Programar es un flujo por pasos con su propia barra inferior.
  const focus = pathname.startsWith('/app/programar') || pathname.startsWith('/app/activar')
  return (
    <div className="theme-apple min-h-svh bg-surface text-ink">
      <SecurityKeyPrompt />
      {tour && <GuidedTour steps={CLIENT_STEPS} onClose={() => { setTour(false); navigate('/app'); if (!user?.tours?.client) tourSeen('client') }} />}
      <header className="relative z-30 border-b border-black/5 bg-white/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-1">
            {focus && <button onClick={() => navigate('/app')} className="press -ml-2 grid size-10 cursor-pointer place-items-center rounded-full hover:bg-surface" aria-label="Volver"><Icon name="arrow_back" size={22} /></button>}
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            {/* Sin botón de Salir a la vista: se cierra sesión desde la inicial. */}
            <div ref={menuRef} className="relative">
              <button type="button" onClick={() => { setMenu(m => !(m && openedAt === pathname)); setOpenedAt(pathname) }} aria-expanded={menu} aria-label="Mi cuenta" title={user?.email}
                className="press grid size-8 cursor-pointer place-items-center rounded-full bg-gradient-to-br from-primary to-[#7C3AED] text-[13px] font-semibold text-white">{user?.name?.[0]?.toUpperCase() ?? 'T'}</button>
              {menu && openedAt === pathname && (
                <>
                  <div className="anim-fade-up absolute right-0 top-10 z-50 w-64 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
                    <p className="truncate border-b border-line px-4 py-3 text-[13px]"><b className="block text-[14px]">{user?.name}</b><span className="text-muted">{user?.email}</span></p>
                    <button type="button" onClick={() => { setMenu(false); navigate('/app/ajustes') }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold hover:bg-surface">
                      <Icon name="settings" size={18} />Ajustes
                    </button>
                    <button type="button" onClick={() => { setMenu(false); navigate('/app/ajustes#pagos') }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold hover:bg-surface">
                      <Icon name="credit_card" size={18} />Suscripción y pagos
                    </button>
                    <button type="button" onClick={() => { setMenu(false); navigate('/app/seguridad') }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold hover:bg-surface">
                      <Icon name="shield" size={18} />Seguridad
                    </button>
                    <button type="button" onClick={() => { setMenu(false); navigate('/app?tutorial=1') }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold hover:bg-surface">
                      <Icon name="help" size={18} />Ver tutorial
                    </button>
                    <a href={whatsappLink('Hola, necesito ayuda con mi cuenta de ClipCard.')} target="_blank" rel="noreferrer" onClick={() => setMenu(false)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold hover:bg-surface">
                      <Icon name="support_agent" size={18} />Ayuda por WhatsApp
                    </a>
                    <button type="button" onClick={() => { setMenu(false); logout(); navigate('/login') }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold text-danger hover:bg-surface">
                      <Icon name="logout" size={18} />Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-3xl px-4 pb-3 lg:block" aria-label="Secciones">
          <div className="flex gap-0.5 overflow-x-auto rounded-[11px] bg-[#E8E8ED] p-0.5">
            {nav.map(([label, icon, to]) => (
              <NavLink key={to} to={to} end={to === '/app'}
                className={({ isActive }) => `press flex h-8 flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-2.5 text-[13px] transition-all duration-200 ${isActive ? 'bg-white font-semibold text-ink shadow-[0_3px_8px_rgba(0,0,0,.12),0_1px_1px_rgba(0,0,0,.04)]' : 'text-ink/70 hover:text-ink'}`}>
                <span className="hidden min-[420px]:inline-flex"><Icon name={icon} size={17} /></span>{label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main key={pathname} className={`anim-page mx-auto max-w-3xl overflow-x-clip p-4 sm:p-6 ${focus ? '' : 'pb-28 sm:pb-28 lg:pb-6'}`}><Outlet /></main>
      {!focus && <BottomNav tabs={nav.filter(([, , to]) => TABS.includes(to)).map(([label, icon, to]) => ({ label, icon, to, end: to === '/app' }))} onMore={() => setMore(true)} moreActive={moreActive} />}
      <Sheet open={more} onClose={() => setMore(false)} title="Más">
        <div className="-mx-1 flex flex-col pb-1">
          {MORE.map(([label, icon, to, hint]) => {
            const on = pathname === to || pathname.startsWith(to + '/')
            return (
              <button key={to} type="button" onClick={() => go(to)} className={`press flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 text-left ${on ? 'bg-primary-soft' : 'hover:bg-surface'}`}>
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? 'bg-primary text-white' : 'bg-surface text-ink'}`}><Icon name={icon} size={22} /></span>
                <span className="min-w-0 flex-1"><b className="block text-[15px]">{label}</b><span className="text-[13px] text-muted">{hint}</span></span>
                <Icon name="chevron_right" size={20} className="text-muted" />
              </button>
            )
          })}
          <div className="my-2 border-t border-line" />
          <button type="button" onClick={() => go('/app?tutorial=1')} className="press flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[14px] font-semibold hover:bg-surface"><Icon name="help" size={20} />Ver tutorial</button>
          <a href={whatsappLink('Hola, necesito ayuda con mi cuenta de ClipCard.')} target="_blank" rel="noreferrer" onClick={() => setMore(false)} className="press flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[14px] font-semibold hover:bg-surface"><Icon name="support_agent" size={20} />Ayuda por WhatsApp</a>
        </div>
      </Sheet>
    </div>
  )
}
