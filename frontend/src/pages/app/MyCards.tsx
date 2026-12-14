import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, Icon, Loading } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { myCards, type MyCard } from '../../api/app'

const delay = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

// Color de cada tipo de tarjeta, como las tarjetas de Apple Wallet.
const LOOK: Record<string, { label: string; icon: string; bg: string }> = {
  WiFi: { label: 'Wi‑Fi', icon: 'wifi', bg: 'linear-gradient(145deg,#5AC8FA 0%,#007AFF 55%,#0A4FD6 100%)' },
  'Mini página': { label: 'Mini web', icon: 'web', bg: 'linear-gradient(145deg,#A78BFA 0%,#7C3AED 55%,#5B21B6 100%)' },
  'Google Reviews': { label: 'Reseñas', icon: 'star', bg: 'linear-gradient(145deg,#FFD66B 0%,#F59E0B 55%,#D97706 100%)' },
  Instagram: { label: 'Instagram', icon: 'photo_camera', bg: 'linear-gradient(145deg,#FEDA75 0%,#D62976 50%,#962FBF 100%)' },
  WhatsApp: { label: 'WhatsApp', icon: 'chat', bg: 'linear-gradient(145deg,#5BE584 0%,#25D366 50%,#128C7E 100%)' },
  Facebook: { label: 'Facebook', icon: 'thumb_up', bg: 'linear-gradient(145deg,#6FA8FF 0%,#1877F2 60%,#0E5AC8 100%)' },
}
const DEFAULT_LOOK = { label: 'Enlace', icon: 'link', bg: 'linear-gradient(145deg,#8E8E93 0%,#48484A 100%)' }
const UNSET_LOOK = { label: 'Sin configurar', icon: 'add', bg: 'linear-gradient(145deg,#E5E5EA 0%,#C7C7CC 100%)' }

const isReady = (c: MyCard) => !!(c.destinationUrl || c.pageId || c.wifiSsid)

/** Estado con punto de color, como en iOS. */
function Status({ c }: { c: MyCard }) {
  const ready = isReady(c)
  const s = !ready ? { t: 'Por configurar', dot: 'bg-[#FF9500]' } : c.status === 'Desactivada' ? { t: 'Pausada', dot: 'bg-[#8E8E93]' } : c.status === 'Activa' ? { t: 'Activa', dot: 'bg-[#34C759]' } : { t: c.status, dot: 'bg-[#FF9500]' }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
      <span className={`size-1.5 rounded-full ${s.dot}`} />{s.t}
    </span>
  )
}

/** Una ClipCard como tarjeta física: color de su tipo, ícono, nombre, negocio, estado y escaneos. */
function CardTile({ c, i }: { c: MyCard; i: number }) {
  const ready = isReady(c)
  const look = !ready ? UNSET_LOOK : LOOK[c.destination ?? ''] ?? DEFAULT_LOOK
  const dark = ready
  return (
    <Link to={ready ? `/app/tarjetas/${c.publicId}` : `/app/programar?serie=${c.publicId}`}
      className="anim-fade-up group relative block aspect-[1.7/1] overflow-hidden rounded-[22px] p-4 shadow-[0_14px_30px_-18px_rgba(0,0,0,.45)] transition-transform duration-200 active:scale-[0.98]"
      style={{ ...delay(i * 0.06), background: look.bg }}>
      {/* Brillo y anillos sutiles, como plástico */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-black/10" />
      <span className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full border-[18px] border-white/10" />

      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <span className={`grid size-10 place-items-center rounded-[12px] ${dark ? 'bg-white/20 text-white' : 'bg-white text-[#8E8E93]'} backdrop-blur-md`}>
            <Icon name={look.icon} size={22} fill={look.icon === 'star'} />
          </span>
          {ready ? <Status c={c} /> : <span className="rounded-full bg-[#FF9500] px-2.5 py-1 text-[12px] font-semibold text-white">Por configurar</span>}
        </div>

        <div className={dark ? 'text-white' : 'text-[#1c1c1e]'}>
          <p className="truncate text-[20px] font-semibold leading-tight tracking-[-0.01em]">{c.name ?? (ready ? c.business : null) ?? 'Mi ClipCard'}</p>
          <div className={`mt-1 flex items-end justify-between gap-3 text-[13px] ${dark ? 'text-white/80' : 'text-[#6e6e73]'}`}>
            <span className="min-w-0 truncate">{ready ? `${look.label}${c.business && c.business !== c.name ? ` · ${c.business}` : ''}` : 'Toca para elegir qué hace'}</span>
            <span className="shrink-0 font-mono text-[12px] tracking-[0.12em] opacity-90">{c.publicId}</span>
          </div>
          {ready && (
            <div className={`mt-2.5 flex items-center gap-1.5 border-t pt-2.5 text-[13px] ${dark ? 'border-white/20' : 'border-black/10'}`}>
              <Icon name="contactless" size={16} />
              <b className="text-[15px] tabular-nums">{c.interactions.total.toLocaleString('es-MX')}</b>
              <span className="opacity-80">{c.interactions.total === 1 ? 'escaneo' : 'escaneos'}</span>
              {c.interactions.today > 0 && <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">+{c.interactions.today} hoy</span>}
            </div>
          )}
        </div>
      </div>
    </Link>
  )
}

// Mis tarjetas al estilo de Apple Wallet: cada ClipCard como tarjeta física, con su color, estado y escaneos.
export default function MyCards() {
  const { data, error, loading, reload } = useAsync(myCards)
  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorState text={error ?? undefined} onRetry={reload} />
  const active = data.filter(c => isReady(c) && c.status === 'Activa').length
  const total = data.reduce((n, c) => n + c.interactions.total, 0)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] font-bold leading-none tracking-[-0.02em]">Tarjetas</h1>
          {data.length > 0 && (
            <p className="mt-2 text-[15px] text-muted">{active} {active === 1 ? 'activa' : 'activas'} · {total.toLocaleString('es-MX')} {total === 1 ? 'escaneo' : 'escaneos'}</p>
          )}
        </div>
        <Link to="/app/programar" aria-label="Programar una ClipCard" className="grid size-10 place-items-center rounded-full bg-[#007AFF] text-white shadow-[0_6px_14px_-6px_rgba(0,122,255,.7)] transition-transform active:scale-90">
          <Icon name="add" size={24} />
        </Link>
      </div>

      {data.length === 0 ? (
        <Link to="/app/programar" className="anim-fade-up flex aspect-[1.7/1] flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-[#C7C7CC] text-center text-[#8E8E93] transition-colors active:bg-white">
          <span className="grid size-12 place-items-center rounded-full bg-white"><Icon name="add" size={28} className="text-[#007AFF]" /></span>
          <p className="text-[17px] font-semibold text-ink">Agrega tu primera ClipCard</p>
          <p className="text-[14px]">Con el ID y la clave que te mandamos.</p>
        </Link>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          {data.map((c, i) => <CardTile key={c.publicId} c={c} i={i} />)}
        </div>
      )}
    </div>
  )
}
