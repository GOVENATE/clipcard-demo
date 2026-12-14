import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, Logo } from '../components/ui'
import { homeFor, useAuth } from '../auth/useAuth'
import { loadDemo, useDemo } from './useDemo'

const pad = (n: number) => String(n).padStart(2, '0')

/** Portada de demo.test: entrar al panel del negocio de ejemplo o abrir la MiniWeb que ven sus clientes. */
export default function DemoHome() {
  const [info, setInfo] = useDemo()
  const { user, demoLogin } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  const left = info ? Math.max(0, Math.round((Date.parse(info.resetsAt) - now) / 1000)) : null
  // Pasó el reinicio: se pide la hora del siguiente.
  useEffect(() => {
    if (left !== 0) return
    const t = setTimeout(() => { void loadDemo(true).then(d => { if (d) setInfo(d) }) }, 15000)
    return () => clearTimeout(t)
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  async function enter() {
    setBusy(true); setError('')
    try {
      navigate(homeFor(await demoLogin('cliente')))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const web = info?.miniweb ?? null
  const wa = info ? `https://wa.me/${info.whatsapp}?text=${encodeURIComponent('Hola, probé la demo de ClipCard y quiero más información.')}` : null
  const clock = left === null ? '—' : left > 0 ? `${Math.floor(left / 60)}:${pad(left % 60)}` : 'reiniciando…'
  const card = 'press group flex flex-col overflow-hidden rounded-3xl bg-white/[.06] text-left ring-1 ring-white/10 transition hover:bg-white/[.1] hover:ring-white/25'

  return (
    <div className="theme-apple relative min-h-svh overflow-hidden bg-black text-white">
      <div className="pointer-events-none absolute -right-40 -top-40 size-[640px] rounded-full bg-primary/40 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 top-[420px] size-[420px] rounded-full bg-[#BF5AF2]/25 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-12 px-5 pb-12 pt-6 sm:px-8 lg:gap-14 lg:pt-10">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo dark />
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white/80 ring-1 ring-white/15">Demo</span>
          </div>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="press flex h-10 items-center gap-2 rounded-full bg-[#25D366] px-4 text-[14px] font-bold text-white hover:brightness-95">
              <Icon name="chat" size={18} fill /> <span className="hidden sm:inline">Hablar con ventas</span><span className="sm:hidden">WhatsApp</span>
            </a>
          )}
        </header>

        <section className="anim-fade-up flex max-w-3xl flex-col gap-5">
          <h1 className="text-[40px] font-semibold leading-[1.05] tracking-tight sm:text-[56px]">Prueba ClipCard por dentro.</h1>
          <p className="max-w-2xl text-[17px] leading-relaxed text-white/65 sm:text-[19px]">
            <b className="font-semibold text-white">Café Aurora</b> es un negocio de ejemplo con 30 días de escaneos, reseñas, menú, ruleta y lealtad. Entra a su panel o mira lo que ven sus clientes. Sin registro y sin contraseña.
          </p>
          <span className="flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white/70 ring-1 ring-white/10">
            <Icon name="restart_alt" size={16} /> Los datos vuelven a empezar en <span className="font-mono tabular-nums text-white">{clock}</span>
          </span>
        </section>

        {error && <div className="rounded-xl bg-red-500/15 px-4 py-3 text-[14px] font-semibold text-red-200 ring-1 ring-red-400/30">{error}</div>}

        <section aria-label="Elige qué probar" className="grid gap-5 md:grid-cols-2">
          {/* Panel del negocio */}
          {user
            ? <Link to={homeFor(user)} className={card}><PanelCard busy={false} cta="Seguir en el panel" /></Link>
            : <button type="button" onClick={enter} disabled={busy || !info} className={`${card} disabled:opacity-60`}><PanelCard busy={busy} cta="Entrar como negocio" /></button>}

          {/* MiniWeb que ven los clientes */}
          {web ? (
            <a href={web.url} target="_blank" rel="noreferrer" className={card}>
              <span className="relative block h-36 bg-white/10">
                {web.cover && <img src={web.cover} alt="" className="size-full object-cover opacity-80" />}
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                {web.logo && <img src={web.logo} alt="" className="absolute -bottom-7 left-6 size-16 rounded-full object-cover ring-4 ring-black" />}
              </span>
              <span className="flex flex-1 flex-col gap-5 p-6 pt-10">
                <span className="flex flex-col gap-1">
                  <span className="text-[22px] font-semibold tracking-tight">La MiniWeb que ven los clientes</span>
                  <span className="text-[14px] text-white/60">Lo que abre el cliente de {web.name} al tocar la tarjeta o escanear el QR.</span>
                </span>
                <ul className="flex flex-col gap-2 text-[14px] text-white/75">
                  {['Deja una reseña en Google', 'Gira la ruleta y gana un premio', 'Menú, promociones y tarjeta de lealtad'].map(t => (
                    <li key={t} className="flex items-start gap-2"><Icon name="check" size={18} className="mt-px text-white/50" />{t}</li>
                  ))}
                </ul>
                <span className="mt-auto flex h-12 items-center justify-center gap-2 rounded-xl bg-white/15 text-[15px] font-bold text-white ring-1 ring-white/20 transition group-hover:bg-white/25">
                  Abrir la MiniWeb <Icon name="open_in_new" size={18} />
                </span>
              </span>
            </a>
          ) : <div className="h-[420px] animate-pulse rounded-3xl bg-white/[.06] ring-1 ring-white/10" />}
        </section>

        <footer className="flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>Todos los visitantes comparten esta demo: no escribas datos reales. Pagos, contraseñas, Google y WhatsApp solo funcionan en una cuenta real.</p>
          <a href="https://example.com" className="shrink-0 font-semibold text-white/70 hover:text-white">example.com</a>
        </footer>
      </div>
    </div>
  )
}

function PanelCard({ busy, cta }: { busy: boolean; cta: string }) {
  return (
    <span className="flex flex-1 flex-col gap-5 p-6">
      <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-[#2F5BFF] to-[#6A5CFF] shadow-lg">
        <Icon name={busy ? 'progress_activity' : 'storefront'} size={28} className={busy ? 'animate-spin' : ''} />
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[22px] font-semibold tracking-tight">El panel del negocio</span>
        <span className="text-[14px] text-white/60">Lo que ve el dueño en su celular o computadora.</span>
      </span>
      <ul className="flex flex-col gap-2 text-[14px] text-white/75">
        {['Escaneos, clics y opiniones de 30 días', 'Edita el menú, promociones y la ruleta', 'Clientes de la tarjeta de lealtad'].map(t => (
          <li key={t} className="flex items-start gap-2"><Icon name="check" size={18} className="mt-px text-white/50" />{t}</li>
        ))}
      </ul>
      <span className="mt-auto flex h-12 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-bold text-black transition group-hover:gap-3">
        {cta} <Icon name="arrow_forward" size={18} />
      </span>
    </span>
  )
}
