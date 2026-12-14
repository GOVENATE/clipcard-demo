import type { CSSProperties } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Icon, Logo } from '../components/ui'

const delay = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

export function AuthLayout() {
  const { pathname } = useLocation()
  const isAdmin = pathname === '/admin/login'
  const isLogin = pathname === '/login' || isAdmin
  return (
    // El admin conserva su estilo; el cliente (login, crear cuenta, recuperar) usa el tema Apple.
    <div className={`flex min-h-svh ${isAdmin ? '' : 'theme-apple'}`}>
      <aside className={`relative hidden w-[45%] max-w-[648px] shrink-0 flex-col justify-between overflow-hidden p-14 lg:flex ${isAdmin ? 'bg-night' : 'bg-black'}`}>
        <div className="pointer-events-none absolute -bottom-40 -right-24 size-[520px] rounded-full bg-primary/40 blur-3xl" />
        {!isAdmin && <div className="pointer-events-none absolute -left-20 top-24 size-[360px] rounded-full bg-[#BF5AF2]/25 blur-3xl" />}
        <div className="relative"><Logo dark /></div>

        {/* Tarjeta flotando con ondas NFC (mini animación) */}
        <div className="relative flex items-center justify-center py-6" aria-hidden>
          <div className="relative grid size-72 place-items-center">
            {[0, 0.8, 1.6].map(d => <span key={d} className="anim-ring absolute inset-14 rounded-full border border-white/30" style={delay(d)} />)}
            <div className="anim-float relative flex h-[150px] w-[236px] flex-col justify-between rounded-[22px] bg-gradient-to-br from-[#2F5BFF] to-[#1B2E8F] p-5 shadow-[0_30px_60px_-20px_rgba(47,91,255,.8)]">
              <img src="/logo-horizontal-white.png" alt="" className="h-6 w-auto self-start" />
              <div className="flex items-end justify-between text-white">
                <span className="grid size-12 place-items-center rounded-xl bg-white text-black"><Icon name="qr_code_2" size={36} /></span>
                <Icon name="contactless" size={34} />
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex flex-col gap-3">
          <h2 className="text-[40px] font-semibold leading-[1.08] tracking-tight text-white">
            {isLogin ? 'Administra cada interacción.' : 'Convierte un toque en una reseña.'}
          </h2>
          <p className="text-[17px] text-white/60">
            {isAdmin
              ? 'Administra ClipCards, pedidos, cuentas e inventario.'
              : isLogin
              ? 'Administra tus ClipCards y consulta tus interacciones.'
              : 'Administra tus ClipCards, activa tarjetas y consulta tus interacciones.'}
          </p>
        </div>
      </aside>
      <main className="flex flex-1 items-center justify-center bg-white px-6 py-12">
        <div key={pathname} className="anim-fade-up w-full max-w-[400px]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
