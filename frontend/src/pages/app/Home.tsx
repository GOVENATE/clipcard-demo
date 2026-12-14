import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorState, Icon, Loading } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { CountUp } from '../../components/ui/CountUp'
import { confirmPlan, summary, myPages, myPageClicks, myPageReport, type Summary } from '../../api/app'
import { Sheet, useToast } from '../../components/ui'
import { openClientTour } from '../../components/tour/clientTour'
import { useAuth } from '../../auth/useAuth'
import { MySubscription } from '../../components/billing/MySubscription'
import { ClickStats } from '../../components/stats/ClickStats'
import type { BusinessPage } from '../../api/types'
import { DESTS } from './destinations'
import { isPaidPlan } from './plans'

// Punto de color de la etiqueta del plan según su estado en Stripe.
const PLAN_DOT = { none: 'bg-white/50', trial: 'bg-[#22D3EE]', active: 'bg-[#34C759]', warn: 'bg-amber-400', paused: 'bg-red-400' } as const

const delay = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')

function Tile({ icon, tone, value, label, sub, off, to, d }: { icon: string; tone: string; value: number | string; label: string; sub?: string; off?: boolean; to?: string; d: number }) {
  const body = (
    <div className="flex h-full flex-col justify-between gap-3 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03]">
      <div className="flex items-center justify-between">
        <span className={`grid size-9 place-items-center rounded-xl ${off ? 'bg-surface text-muted' : tone}`}><Icon name={icon} size={19} /></span>
        {to && <Icon name="chevron_right" size={18} className="text-muted" />}
      </div>
      {off ? (
        <div><p className="text-[15px] font-semibold">{label}</p><p className="mt-0.5 text-[13px] font-semibold text-primary">Actívalo ›</p></div>
      ) : (
        <div>
          <p className="text-[26px] font-semibold leading-none tracking-tight tabular-nums">{typeof value === 'number' ? <CountUp value={value} /> : value}</p>
          <p className="mt-1.5 text-[13px] font-medium text-ink">{label}</p>
          {sub && <p className="text-[12px] text-muted">{sub}</p>}
        </div>
      )}
    </div>
  )
  return (
    <div className="anim-fade-up" style={delay(d)}>
      {to ? <Link to={to} className="press lift block h-full rounded-[22px]">{body}</Link> : body}
    </div>
  )
}

type Modules = NonNullable<Summary['modules']>

/** Lo que más se usa en el día: escanear la tarjeta de lealtad, el menú, la mini página y las opiniones. */
function QuickActions({ m }: { m: Modules }) {
  const items: [string, string, string][] = [
    [m.loyalty.on ? 'Escanear cliente' : 'Lealtad', 'qr_code_scanner', m.loyalty.on ? '/app/lealtad?escanear=1' : '/app/lealtad'],
    ['Menú', 'restaurant_menu', '/app/menu'],
    ['Mi página', 'web', '/app/pagina'],
    ['Opiniones', 'reviews', '/app/opiniones'],
  ]
  return (
    <section className="anim-fade-up grid grid-cols-4 gap-2" style={delay(0.08)}>
      {items.map(([label, icon, to], i) => (
        <Link key={to} to={to} className="press flex flex-col items-center gap-1.5 rounded-[18px] bg-white px-1 py-3 text-center shadow-[0_1px_2px_rgba(0,0,0,.04)] ring-1 ring-black/[.03]">
          <span className={`grid size-11 place-items-center rounded-full ${i === 0 ? 'bg-ink text-white' : 'bg-surface text-ink'}`}><Icon name={icon} size={22} /></span>
          <span className="text-[12px] font-semibold leading-tight">{label}</span>
        </Link>
      ))}
    </section>
  )
}

/** Este mes en su negocio: un cuadro por módulo; si está apagado invita a activarlo. */
function ThisMonth({ m, month }: { m: Modules; month: number }) {
  const fourth = m.roulette.on && !m.menu.on
    ? <Tile d={0.3} icon="casino" tone="bg-[#FFF1E0] text-[#C93400]" value={m.roulette.spins} label="Giros de ruleta" to="/app/pagina" />
    : <Tile d={0.3} icon="restaurant_menu" tone="bg-[#FFF1E0] text-[#C93400]" value={m.menu.views} label="Vistas del menú" sub={`${m.menu.items} platillos`} off={!m.menu.on} to="/app/menu" />
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[20px] font-semibold">Este mes</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile d={0.15} icon="contactless" tone="bg-[#E5F1FF] text-[#0071E3]" value={month} label="Escaneos" sub="Tocaron o escanearon" />
        <Tile d={0.2} icon="loyalty" tone="bg-[#F3E8FF] text-[#8E2DE2]" value={m.loyalty.members} label="Miembros de lealtad" sub={`${m.loyalty.activeMonth} vinieron este mes`} off={!m.loyalty.on} to="/app/lealtad" />
        <Tile d={0.25} icon="reviews" tone="bg-[#E8F8EE] text-[#1E8E3E]" value={m.opinions.month} label="Opiniones" sub={m.opinions.avg ? `Promedio ${m.opinions.avg.toFixed(1)} ★` : 'Sin calificaciones aún'} to="/app/opiniones" />
        {fourth}
      </div>
    </section>
  )
}

// Analítica de la cuenta: cuántas personas tocaron o escanearon sus tarjetas cada día.
function DailyScans({ daily }: { daily: Summary['daily'] }) {
  const max = Math.max(1, ...daily.map(d => d.scans))
  const week = daily.reduce((n, d) => n + d.scans, 0)
  return (
    <div className="anim-fade-up rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03]" style={delay(0.3)}>
      <div className="flex items-baseline justify-between">
        <p className="text-[17px] font-semibold">Escaneos por día</p>
        <p className="text-[13px] text-muted"><CountUp value={week} /> en 7 días</p>
      </div>
      <div className="mt-5 grid h-36 grid-cols-7 items-end gap-2.5">
        {daily.map((d, i) => {
          const today = i === daily.length - 1
          return (
            <div key={d.date} className="flex h-full flex-col items-center justify-end gap-1.5">
              <span className={`text-[11px] tabular-nums ${today ? 'font-semibold text-ink' : 'text-muted'}`}>{d.scans}</span>
              <span className={`anim-bar w-full max-w-7 rounded-full ${today ? 'bg-gradient-to-t from-[#2F5BFF] to-[#7C3AED]' : 'bg-gradient-to-t from-[#C7D2FE] to-[#E0E7FF]'}`}
                style={{ height: `${Math.max(6, (d.scans / max) * 100)}%`, ...delay(0.35 + i * 0.05) }} />
              <span className={`text-[11px] capitalize ${today ? 'font-semibold text-primary' : 'text-muted'}`}>{today ? 'Hoy' : dayLabel(d.date)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Prueba piloto (sin tarjeta bancaria): cuántos días le quedan, o que ya terminó y su ClipCard está en pausa. */
function CardReminder({ plan, billing }: { plan: string; billing: NonNullable<Summary['billing']> }) {
  if (billing.hasCard || !billing.freeUntil) return null
  const end = new Date(`${billing.freeUntil}T12:00:00`)
  const date = end.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })
  const left = billing.daysLeft ?? 0
  const ended = billing.paused
  const title = ended ? 'Terminó tu prueba piloto'
    : left < 1 ? 'Hoy es el último día de tu prueba piloto' : left === 1 ? 'Te queda 1 día de prueba piloto' : `Te quedan ${left} días de prueba piloto`
  const text = ended ? 'Gracias por ser parte del piloto. Tus ClipCards están en pausa: actívalas de nuevo cuando quieras.'
    : `Tu prueba piloto es sin costo y termina el ${date}. Mientras tanto, úsala con tus clientes y cuéntanos qué te parece.`
  return (
    <div className={`anim-fade-up flex flex-col gap-3 rounded-[22px] p-5 sm:flex-row sm:items-center ${ended ? 'bg-red-50 text-danger' : left <= 7 ? 'bg-amber-50 text-amber-900' : 'bg-primary-soft text-primary'}`}>
      <Icon name={ended ? 'pause_circle' : 'rocket_launch'} size={28} className="shrink-0" />
      <div className="flex-1">
        <b className="block text-[16px]">{title}</b>
        <p className="text-[14px] opacity-80">{text}</p>
      </div>
      {ended && <Link to={`/app/comprar?plan=${encodeURIComponent(plan)}`} className="ui-btn inline-flex h-11 shrink-0 items-center justify-center bg-primary px-5 text-[15px] text-white hover:bg-primary-dark">Reactivar mis ClipCards</Link>}
    </div>
  )
}

// Al volver de Stripe se confirma el pago antes de mostrar el panel, para que ya no pida agregar la tarjeta.
const returnedFromStripe = () => {
  const p = new URLSearchParams(window.location.search)
  return p.get('plan') === 'ok' || p.get('plan') === 'anual' ? p.get('session_id') ?? '' : null
}
const loadHome = async () => {
  const session = returnedFromStripe()
  if (session !== null) await confirmPlan(session || null).catch(() => {})
  return summary()
}

export default function Home() {
  const { data: s, error, loading, reload } = useAsync(loadHome)
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  // Tutorial de primera vez: cuando ya tiene su tarjeta activada y llega a su panel (no mientras sale el "¡Gracias!" de Stripe).
  // Con ?tutorial=1 (menú de la cuenta) se vuelve a ver.
  const replay = params.get('tutorial') === '1'
  const hasCard = !!s && s.active + s.unconfigured > 0
  useEffect(() => {
    if (!s) return
    if (replay) { openClientTour(); params.delete('tutorial'); setParams(params, { replace: true }); return }
    if (hasCard && !user?.tours?.client && !params.get('plan')) openClientTour()
  }, [hasCard]) // eslint-disable-line react-hooks/exhaustive-deps
  if (loading && !s) return <Loading />
  if (error || !s) return <ErrorState text={error ?? undefined} onRetry={reload} />
  const business = isPaidPlan(s.plan)
  return (
    <div className="flex flex-col gap-6">
      <Thanks />
      {s.billing && <CardReminder plan={s.plan} billing={s.billing} />}
      {/* Portada del panel: saludo, plan y lo más importante de hoy. */}
      <section data-tour="resumen" className="anim-fade-up relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2F5BFF] via-[#4F46E5] to-[#7C3AED] p-6 text-white shadow-[0_20px_50px_-24px_rgba(79,70,229,.7)]">
        <span className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-[#22D3EE]/20 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-white/70">{new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="mt-1 text-[32px] font-semibold leading-none">Hola, {s.name.split(' ')[0]}</h1>
          </div>
          <span className="flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold ring-1 ring-white/25 backdrop-blur"><span className={`size-2 rounded-full ${PLAN_DOT[s.planStatus?.tone ?? 'active']}`} />{s.planStatus?.label ?? `Plan ${s.plan}`}</span>
        </div>
        <div className="relative mt-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex gap-8">
            <div><p className="text-[44px] font-semibold leading-none tabular-nums"><CountUp value={s.today} /></p><p className="mt-1 text-[13px] text-white/75">escaneos hoy</p></div>
            <div><p className="text-[44px] font-semibold leading-none tabular-nums"><CountUp value={s.daily.reduce((n, d) => n + d.scans, 0)} /></p><p className="mt-1 text-[13px] text-white/75">en 7 días</p></div>
          </div>
          <Link to="/app/programar" className="press flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[13px] font-semibold text-white ring-1 ring-white/30 backdrop-blur"><Icon name="add" size={18} />Programar ClipCard</Link>
        </div>
      </section>

      {s.modules && s.modules.pages > 0 && <QuickActions m={s.modules} />}
      {s.modules && s.modules.pages > 0 && <ThisMonth m={s.modules} month={s.month} />}
      <DailyScans daily={s.daily} />

      {s.billing?.subscription && <MySubscription billing={s.billing} onChange={reload} />}

      {business && <MiniWebClicks />}

      {(
        <section className="anim-fade-up flex flex-col gap-3" style={delay(0.35)}>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[22px] font-semibold">Tus ClipCards</h2>
            <Link to="/app/tarjetas" className="text-[14px] font-semibold text-primary">{s.active} {s.active === 1 ? 'activa' : 'activas'} ›</Link>
          </div>
          {s.unconfigured > 0 && (
            <Link to="/app/tarjetas" className="press flex items-center gap-3 rounded-[18px] bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
              <Icon name="info" size={20} /><span className="flex-1">Tienes <b>{s.unconfigured}</b> {s.unconfigured === 1 ? 'tarjeta sin configurar' : 'tarjetas sin configurar'}.</span><Icon name="chevron_right" size={20} />
            </Link>
          )}
          {s.businesses.length === 0 ? (
            <div className="rounded-[22px] bg-white p-6 text-center text-[15px] text-muted">
              Aún no tienes ClipCards activas. <Link to="/app/programar" className="text-primary">Programa la primera ›</Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03]">
              {s.businesses.map(b => {
                const d = DESTS.find(x => x.key === b.destination)
                return (
                  <div key={b.name} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full ${d?.tone ?? 'bg-surface text-muted'}`}><Icon name={d?.icon ?? 'link'} size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{b.name}</p>
                      <p className="text-[13px] text-muted">{b.cards} {b.cards === 1 ? 'tarjeta' : 'tarjetas'} · {b.destination}</p>
                    </div>
                    {business && <div className="text-right"><p className="text-[20px] font-semibold tabular-nums"><CountUp value={b.total} /></p><p className="text-[11px] text-muted">escaneos</p></div>}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

/** Clics en la mini web del negocio (la primera, o la que elija si tiene varias) y su reporte del mes. */
function MiniWebClicks() {
  const [pages, setPages] = useState<BusinessPage[] | null>(null)
  const [current, setCurrent] = useState<number | null>(null)
  useEffect(() => { myPages().then(p => { setPages(p); setCurrent(p[0]?.id ?? null) }).catch(() => setPages([])) }, [])
  if (!pages?.length || current === null) return null
  return (
    <section className="anim-fade-up flex flex-col gap-3" style={delay(0.3)}>
      <h2 className="text-[22px] font-semibold">Tu mini web</h2>
      {pages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {pages.map(p => <button key={p.id} type="button" onClick={() => setCurrent(p.id)} className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${current === p.id ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-white text-muted'}`}>{p.name}</button>)}
        </div>
      )}
      <div className="rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03] sm:p-5"><ClickStats pageId={current} load={myPageClicks} report={myPageReport} compact /></div>
      {/* Piloto: "Mide tus seguidores de Instagram" (InstagramGrowth) escondido por ahora. */}
    </section>
  )
}

/** Al volver de Stripe: un mensaje de gracias (una sola vez). */
function Thanks() {
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  useEffect(() => {
    const ig = params.get('instagram')
    if (!ig) return
    toast(ig === 'ok' ? '¡Instagram conectado! ✓' : ig === 'cancelado' ? 'No se conectó Instagram.' : 'No pudimos conectar tu Instagram. Revisa que sea cuenta de empresa o creador.')
    params.delete('instagram'); setParams(params, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const kind = params.get('plan')
  const [open, setOpen] = useState(kind === 'ok' || kind === 'anual')
  const close = () => { setOpen(false); params.delete('plan'); params.delete('session_id'); setParams(params, { replace: true }) }
  return (
    <Sheet open={open} onClose={close}>
      <div className="flex flex-col items-center gap-3 pb-2 text-center">
        <div className="anim-pop grid size-20 place-items-center rounded-full bg-gradient-to-br from-[#2F5BFF] to-[#7C3AED] text-white shadow-xl shadow-primary/30"><Icon name="favorite" size={40} fill /></div>
        <h2 className="text-[24px] font-bold">¡Gracias! Ya estás con nosotros</h2>
        <p className="text-[15px] text-muted">{kind === 'anual'
          ? 'Tu plan anual quedó activo. Tus ClipCards siguen funcionando todo el año sin preocuparte por pagos.'
          : 'Tu tarjeta quedó registrada y tus ClipCards siguen funcionando. No se te cobra nada hasta que termine tu mes gratis.'}</p>
        <p className="text-[13px] text-muted">Puedes cancelar cuando quieras desde tu Inicio.</p>
        <button type="button" onClick={close} className="ui-btn mt-1 h-12 w-full cursor-pointer bg-primary text-[16px] text-white">¡Vamos!</button>
      </div>
    </Sheet>
  )
}
