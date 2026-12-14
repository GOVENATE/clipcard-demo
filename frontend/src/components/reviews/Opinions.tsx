import { useCallback, useEffect, useState } from 'react'
import { BrandIcon, Icon } from '../ui'
import { ReviewsGrowth } from './ReviewsGrowth'
import type { OpinionFilter, OpinionItem, OpinionsFeed } from '../../api/types'

const Stars = ({ n, size = 15 }: { n: number; size?: number }) => (
  <span className="inline-flex text-amber-400" aria-label={`${n} de 5 estrellas`}>
    {[1, 2, 3, 4, 5].map(i => <Icon key={i} name="star" size={size} fill={i <= n} className={i <= n ? '' : 'text-[#D1D1D6]'} />)}
  </span>
)

/** "hace 3 min", "hace 2 h"… para "Actualizado". */
function ago(iso: string | null) {
  if (!iso) return null
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return 'hace un momento'
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`
}

/** Enlace para contestarle a quien dejó su contacto en la encuesta (WhatsApp si es número, correo si tiene @). */
function contactLink(c: string) {
  if (c.includes('@')) return `mailto:${c}`
  const d = c.replace(/\D/g, '')
  return d.length >= 10 ? `https://wa.me/${d.length === 10 ? `52${d}` : d}` : null
}

// Filtros: icono, nombre y cuántas opiniones caen en cada uno (se calcula aquí, sin volver a pedir).
const FILTERS: { key: OpinionFilter; label: string; icon: string; test: (o: OpinionItem) => boolean }[] = [
  { key: 'all', label: 'Todas', icon: 'forum', test: () => true },
  { key: 'google', label: 'Google', icon: 'public', test: o => o.kind === 'google' },
  { key: 'recovered', label: 'Recuperadas', icon: 'shield', test: o => o.kind === 'recovered' },
  { key: '5', label: '5', icon: 'star', test: o => o.rating === 5 },
  { key: '4', label: '4', icon: 'star', test: o => o.rating === 4 },
  { key: 'low', label: '1–3', icon: 'star_half', test: o => o.rating <= 3 },
]

/** Etiqueta de origen de cada opinión. */
function Origin({ o }: { o: OpinionItem }) {
  if (o.kind === 'google') return o.viaClip
    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"><Icon name="contactless" size={13} />Llegó por tu ClipCard</span>
    : null
  if (o.kind === 'recovered') return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"><Icon name="shield" size={13} fill />Recuperada por ClipCard · solo la ves tú</span>
  if (o.kind === 'clip_public') return <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted"><Icon name="north_east" size={13} />Invitado a Google</span>
  return <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary"><Icon name="contactless" size={13} />En tu ClipCard</span>
}

function OpinionCard({ o }: { o: OpinionItem }) {
  const [open, setOpen] = useState(false)
  const long = (o.text?.length ?? 0) > 220
  const google = o.kind === 'google'
  const reply = o.contact ? contactLink(o.contact) : null
  return (
    <article className={`flex flex-col gap-2 rounded-2xl p-4 ${o.kind === 'recovered' ? 'bg-amber-50/70 ring-1 ring-amber-200' : 'bg-white'} ${o.isNew ? 'ring-2 ring-amber-300' : ''}`}>
      <header className="flex items-center gap-3">
        {google ? (o.authorPhoto ? <img src={o.authorPhoto} alt="" referrerPolicy="no-referrer" className="size-9 shrink-0 rounded-full object-cover" />
          : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-[13px] font-semibold text-muted">{o.author?.[0]?.toUpperCase() ?? '?'}</span>)
          : <span className={`grid size-9 shrink-0 place-items-center rounded-full ${o.kind === 'recovered' ? 'bg-amber-200 text-amber-800' : 'bg-primary-soft text-primary'}`}><Icon name={o.kind === 'recovered' ? 'shield' : 'contactless'} size={18} fill /></span>}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold">
            {google ? (o.author ?? 'Cliente de Google') : 'Cliente de tu ClipCard'}
            {google && <BrandIcon brand="google" size={16} className="shrink-0" />}
          </p>
          <p className="flex items-center gap-2 text-[12px] text-muted"><Stars n={o.rating} size={14} />{o.when}{o.card ? ` · ${o.card}` : ''}</p>
        </div>
        {o.isNew && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-white">Nueva</span>}
      </header>
      <Origin o={o} />
      {o.text ? <p className={`whitespace-pre-line text-[14px] leading-relaxed text-ink/85 ${!open && long ? 'line-clamp-4' : ''}`}>{o.text}</p>
        : !google && <p className="text-[14px] text-muted">Sin comentario</p>}
      {long && <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer self-start text-[13px] font-semibold text-primary">{open ? 'Ver menos' : 'Ver más'}</button>}
      {o.images.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          {o.images.map(src => <img key={src} src={src} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />)}
        </div>
      )}
      {o.contact && (
        <p className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-muted">Dejó su contacto: <b className="text-ink">{o.contact}</b></span>
          {reply && <a href={reply} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary"><Icon name="reply" size={16} />Contestarle</a>}
        </p>
      )}
    </article>
  )
}

/**
 * Opiniones del negocio en una sola lista: las reseñas de Google (lo que ve todo el mundo), las malas que ClipCard
 * recuperó en privado y la marca "Llegó por tu ClipCard" en las reseñas de quienes se mandó a Google.
 * Se refresca sola cada minuto (cada 15 s mientras busca en Google).
 */
export function Opinions({ pageId, load, refresh }: {
  pageId: number
  load: (pageId: number, filter?: OpinionFilter) => Promise<OpinionsFeed>
  refresh: (pageId: number) => Promise<{ queued: boolean; message: string }>
}) {
  const [filter, setFilter] = useState<OpinionFilter>('all')
  const [data, setData] = useState<OpinionsFeed | null>(null)
  const [failed, setFailed] = useState(false)

  const fetchNow = useCallback(() => load(pageId).then(d => { setData(d); setFailed(false) }, () => setFailed(true)), [load, pageId])
  // Al abrir, se pide en silencio una revisión de Google (si se revisó hace poco, la API la ignora); luego todo se actualiza solo.
  useEffect(() => { refresh(pageId).catch(() => { /* sin Google conectado o recién revisado */ }) }, [refresh, pageId])
  const status = data?.google.status
  useEffect(() => {
    void fetchNow()
    const busy = status === 'en_cola' || status === 'buscando'
    const t = setInterval(() => { if (document.visibilityState === 'visible') void fetchNow() }, busy ? 15_000 : 60_000)
    return () => clearInterval(t)
  }, [fetchNow, status])

  if (failed && !data) return <p className="rounded-2xl bg-white p-4 text-sm text-muted">No pudimos cargar tus opiniones. Intenta de nuevo en un momento.</p>
  if (!data) return <div className="h-48 animate-pulse rounded-2xl bg-white" />

  const g = data.google, t = data.clip
  const working = g.status === 'en_cola' || g.status === 'buscando'
  const counts = Object.fromEntries(FILTERS.map(f => [f.key, data.items.filter(f.test).length]))
  const shown = data.items.filter(FILTERS.find(f => f.key === filter)!.test)
  const total = g.breakdown ? Object.values(g.breakdown).reduce((a, b) => a + b, 0) : 0
  return (
    <section className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-2">
        {/* Google: lo que ve todo el mundo */}
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-5">
          <div className="flex items-center gap-4">
            <BrandIcon brand="google" size={44} />
            <div>
              <p className="flex items-baseline gap-2"><b className="text-[34px] leading-none">{g.rating?.toFixed(1) ?? '—'}</b><Stars n={Math.round(g.rating ?? 0)} size={18} /></p>
              <p className="text-[13px] text-muted">{g.count != null ? `${g.count.toLocaleString('es-MX')} reseñas en Google` : 'Reseñas en Google'}{g.title ? ` · ${g.title}` : ''}</p>
            </div>
          </div>
          {g.breakdown && total > 0 && (
            <div className="flex flex-col gap-1">
              {['5', '4', '3', '2', '1'].map(n => (
                <div key={n} className="flex items-center gap-2 text-[12px]">
                  <span className="w-2 text-muted">{n}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${((g.breakdown?.[n] ?? 0) / total) * 100}%` }} /></span>
                  <span className="w-8 text-right text-muted">{g.breakdown?.[n] ?? 0}</span>
                </div>
              ))}
            </div>
          )}
          <ReviewsGrowth google={g} />
        </div>
        {/* Lo que hizo la ClipCard */}
        <div className="flex flex-col justify-center gap-3 rounded-2xl bg-gradient-to-br from-[#0f172a] to-[#312e81] p-5 text-white">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-white/70"><Icon name="contactless" size={16} />Lo que hizo tu ClipCard</p>
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-400/20 text-amber-300"><Icon name="shield" size={24} fill /></span>
            <p className="text-[14px] leading-snug"><b className="text-[24px]">{t.recovered}</b> {t.recovered === 1 ? 'opinión mala recuperada' : 'opiniones malas recuperadas'}<br /><span className="text-white/60">Te las dijeron a ti y no llegaron a Google.</span></p>
          </div>
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/20 text-emerald-300"><Icon name="north_east" size={24} /></span>
            <p className="text-[14px] leading-snug"><b className="text-[24px]">{t.sentToGoogle}</b> {t.sentToGoogle === 1 ? 'cliente feliz enviado' : 'clientes felices enviados'} a Google<br /><span className="text-white/60">{t.matched ? `${t.matched} ya ${t.matched === 1 ? 'publicó su reseña' : 'publicaron su reseña'}.` : 'Sus reseñas aparecen marcadas cuando las publican.'}</span></p>
          </div>
        </div>
      </div>

      {/* Filtros: barra deslizable con icono y conteo; la elegida se rellena. */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white/90 p-1 shadow-[0_6px_20px_-14px_rgba(15,23,42,.35)] ring-1 ring-line backdrop-blur [scrollbar-width:none]" role="tablist" aria-label="Filtrar opiniones">
        {FILTERS.map(f => {
          const on = filter === f.key
          const stars = f.icon.startsWith('star')
          return (
            <button key={f.key} type="button" role="tab" aria-selected={on} onClick={() => setFilter(f.key)}
              className={`press flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors ${on ? 'bg-primary text-white shadow-md shadow-primary/30' : 'text-muted hover:bg-surface hover:text-ink'}`}>
              <Icon name={f.icon} size={16} fill={stars || f.key === 'recovered'} className={!on && stars ? 'text-amber-400' : !on && f.key === 'recovered' ? 'text-amber-500' : ''} />
              {f.label}
              <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 ${on ? 'bg-white/25' : 'bg-surface text-muted'}`}>{counts[f.key]}</span>
            </button>
          )
        })}
      </div>
      <p className="flex items-center gap-2 text-[12px] text-muted">
        <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-emerald-500" /></span>
        {working ? 'Revisando Google en este momento…' : g.source === 'places' ? 'En vivo · preparando tu historial de Google.' : `En vivo · Google revisado ${ago(g.syncedAt) ?? '—'}`}
      </p>

      {shown.length ? shown.map(o => <OpinionCard key={`${o.kind}-${o.id}`} o={o} />)
        : <p className="rounded-2xl bg-white p-5 text-center text-sm text-muted">{filter === 'all' ? 'Aún no hay opiniones. Llegarán aquí en cuanto tus clientes califiquen o publiquen en Google.' : filter === 'recovered' ? 'Ninguna opinión mala por ahora. ¡Buen trabajo!' : 'No hay opiniones con ese filtro.'}</p>}

      {g.googleUrl && (
        <a href={g.googleUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-2xl bg-white p-3 text-[14px] font-semibold text-primary">
          Ver todas en Google<Icon name="open_in_new" size={16} />
        </a>
      )}
    </section>
  )
}
