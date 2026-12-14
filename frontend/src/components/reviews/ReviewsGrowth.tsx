import type { GoogleReviewsState } from '../../api/types'

const n = (v: number) => v.toLocaleString('es-MX')
const sign = (v: number) => (v > 0 ? '+' : '')
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

type G = Pick<GoogleReviewsState, 'rating' | 'count' | 'baseline' | 'history'>

/**
 * Crecimiento en Google del negocio: con cuántas reseñas y qué calificación empezó, cómo va hoy y cómo cerró el mes anterior.
 * La línea de tiempo se arma día con día desde que se activa el negocio.
 */
export function ReviewsGrowth({ google: g }: { google: G }) {
  const base = g.baseline
  if (!base || g.count == null) return <p className="rounded-xl bg-surface px-3 py-2 text-[13px] text-muted">Estamos tomando tu punto de partida. En cuanto lo tengamos verás aquí cómo crecen tus reseñas y tu calificación.</p>

  const gained = g.count - (base.count ?? 0)
  const ratingDiff = g.rating != null && base.rating != null ? Math.round((g.rating - base.rating) * 10) / 10 : null

  // Mes anterior: el último dato guardado antes de que empiece este mes.
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0)
  const prev = [...g.history].reverse().find(h => new Date(h.date + 'T00:00:00') < monthStart) ?? null
  const sinceMonth = prev && prev.count != null ? g.count - prev.count : null
  const prevRatingDiff = prev && prev.rating != null && g.rating != null ? Math.round((g.rating - prev.rating) * 10) / 10 : null

  const pts = g.history.filter(h => h.count != null)
  const W = 300, H = 70
  const counts = pts.map(p => p.count!)
  const min = Math.min(...counts), max = Math.max(...counts)
  const x = (i: number) => (i / Math.max(1, pts.length - 1)) * W
  const y = (v: number) => H - 8 - ((v - min) / Math.max(1, max - min)) * (H - 16)

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <p className="text-[14px] font-semibold">Tu crecimiento en Google</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-surface p-3">
          <p className="text-[11px] text-muted">Empezaste</p>
          <p className="mt-0.5 text-[20px] font-semibold leading-none tabular-nums">{n(base.count ?? 0)}</p>
          <p className="mt-1 text-[11px] text-muted">{base.rating != null ? `${base.rating.toFixed(1)} ★` : 'reseñas'}</p>
        </div>
        <div className="rounded-2xl bg-surface p-3">
          <p className="text-[11px] text-muted">Hoy</p>
          <p className="mt-0.5 text-[20px] font-semibold leading-none tabular-nums">{n(g.count)}</p>
          <p className="mt-1 text-[11px] text-muted">{g.rating != null ? `${g.rating.toFixed(1)} ★` : 'reseñas'}</p>
        </div>
        <div className={`rounded-2xl p-3 ${gained > 0 ? 'bg-emerald-50' : 'bg-surface'}`}>
          <p className={`text-[11px] ${gained > 0 ? 'text-emerald-700' : 'text-muted'}`}>Has ganado</p>
          <p className={`mt-0.5 text-[20px] font-semibold leading-none tabular-nums ${gained > 0 ? 'text-emerald-700' : ''}`}>{sign(gained)}{n(gained)}</p>
          <p className={`mt-1 text-[11px] ${gained > 0 ? 'text-emerald-700' : 'text-muted'}`}>{ratingDiff !== null ? `${sign(ratingDiff)}${ratingDiff.toFixed(1)} ★` : 'reseñas'}</p>
        </div>
      </div>
      <p className="text-[12px] text-muted">Punto de partida: {fmtDate(base.at)}.</p>

      {prev && sinceMonth !== null && (
        <p className="rounded-xl bg-surface px-3 py-2 text-[13px]">
          Este mes: <b>{sign(sinceMonth)}{n(sinceMonth)}</b> {Math.abs(sinceMonth) === 1 ? 'reseña' : 'reseñas'}
          {prevRatingDiff !== null && prevRatingDiff !== 0 ? <> · calificación <b>{sign(prevRatingDiff)}{prevRatingDiff.toFixed(1)} ★</b></> : null}
          <span className="text-muted"> (vs. el cierre del mes pasado: {n(prev.count ?? 0)}{prev.rating != null ? ` · ${prev.rating.toFixed(1)} ★` : ''})</span>
        </p>
      )}

      {pts.length > 1
        ? <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full" preserveAspectRatio="none" role="img" aria-label="Reseñas de Google en el tiempo">
            <polyline points={pts.map((p, i) => `${x(i)},${y(p.count!)}`).join(' ')} fill="none" stroke="#F59E0B" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        : <p className="rounded-xl bg-surface px-3 py-2 text-[13px] text-muted">La gráfica se arma día con día. Mañana verás tu primer avance.</p>}
    </div>
  )
}
