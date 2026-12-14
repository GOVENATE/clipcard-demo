import { useEffect, useState } from 'react'
import { BarChart, BrandIcon, Button, Icon, Segmented, useToast, type Brand } from '../ui'
import type { ClickStats as Stats, ClickTarget, MonthlyReport } from '../../api/types'
import { downloadReportExcel, downloadReportPdf, monthLabel } from '../report/monthlyReport'

// Ícono de cada botón de la mini web en la lista de clics.
const brandOf = (target: string): Brand => {
  const [kind, sub] = target.split(':')
  if (kind === 'social') return (sub as Brand) ?? 'social'
  if (kind === 'promo' || kind === 'promos') return 'promos'
  if (kind === 'wifi' || kind === 'wifi_copy' || kind === 'wifi_connect') return 'wifi'
  if (kind === 'menu') return 'menu'
  if (kind === 'loyalty') return 'loyalty'
  return 'google'
}

/** Frase para el negocio: "34 personas le dieron clic a tus redes sociales esta semana". */
function headline(top: ClickTarget | undefined, range: 'week' | 'month') {
  if (!top) return null
  const when = range === 'week' ? 'esta semana' : 'en los últimos 30 días'
  const what: Record<string, string> = { social: 'a tus redes sociales', promos: 'a tus promociones', wifi: 'a tu WiFi', menu: 'a tu menú', reviews: 'a tus reseñas', loyalty: 'a tu programa de lealtad', google: 'para ir a dejarte reseña en Google' }
  const target = what[top.target] ?? `a ${top.label}`
  return `${top.count.toLocaleString('es-MX')} ${top.count === 1 ? 'persona le dio' : 'personas le dieron'} clic ${target} ${when}.`
}

const lastMonths = (count: number) => {
  const out: string[] = []
  const d = new Date()
  for (let i = 0; i < count; i++) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); d.setMonth(d.getMonth() - 1, 1) }
  return out
}

/**
 * Estadísticas de la mini web (lo que tocan los clientes) y el reporte del mes en PDF o Excel.
 * Lo usan el panel del negocio y el admin; cada uno pasa sus funciones para pedir los datos.
 */
export function ClickStats({ pageId, load, report, compact = false }: { pageId: number; load: (id: number, range: 'week' | 'month') => Promise<Stats>; report: (id: number, month: string) => Promise<MonthlyReport>; compact?: boolean }) {
  const toast = useToast()
  const [range, setRange] = useState<'week' | 'month'>('week')
  const [data, setData] = useState<Stats | null>(null)
  const [failed, setFailed] = useState(false)
  const months = lastMonths(12)
  const [month, setMonth] = useState(months[0]!)
  const [busy, setBusy] = useState<'pdf' | 'xlsx' | null>(null)

  useEffect(() => {
    let live = true
    setFailed(false)
    load(pageId, range).then(d => { if (live) setData(d) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [pageId, range, load])

  const download = async (kind: 'pdf' | 'xlsx') => {
    setBusy(kind)
    try {
      const r = await report(pageId, month)
      await (kind === 'pdf' ? downloadReportPdf(r) : downloadReportExcel(r))
    } catch (e) { toast((e as Error).message || 'No se pudo generar el reporte.') }
    setBusy(null)
  }

  // Los clics de "Redes sociales" (abrir la lista) se juntan con los de cada red para la frase principal.
  const groups = (() => {
    if (!data) return []
    const sum = (pred: (t: string) => boolean) => data.targets.filter(t => pred(t.target)).reduce((a, t) => a + t.count, 0)
    const g: ClickTarget[] = [
      { target: 'social', label: 'Redes sociales', count: sum(t => t.startsWith('social:')) || sum(t => t === 'social') },
      { target: 'promos', label: 'Promociones', count: sum(t => t.startsWith('promo:')) || sum(t => t === 'promos') },
      { target: 'wifi', label: 'WiFi', count: sum(t => t === 'wifi') },
      { target: 'menu', label: 'Menú digital', count: sum(t => t === 'menu') },
      { target: 'reviews', label: 'Reseñas', count: sum(t => t === 'reviews') },
      { target: 'google', label: 'Fueron a Google', count: sum(t => t === 'google') },
      { target: 'loyalty', label: 'Lealtad', count: sum(t => t === 'loyalty') },
    ]
    return g.filter(x => x.count).sort((a, b) => b.count - a.count)
  })()
  const max = Math.max(1, ...(data?.targets.map(t => t.count) ?? [1]))
  const change = data && data.previous ? Math.round(((data.total - data.previous) / data.previous) * 100) : null

  return (
    <div className="flex flex-col gap-4">
      <Segmented value={range} onChange={setRange} options={[{ value: 'week', label: 'Esta semana' }, { value: 'month', label: 'Últimos 30 días' }]} />
      {failed ? <p className="text-sm text-muted">No pudimos cargar los clics. Intenta de nuevo más tarde.</p> : !data ? (
        <p className="flex items-center gap-2 text-sm text-muted"><Icon name="progress_activity" size={16} className="animate-spin" />Cargando…</p>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[34px] font-bold leading-none tracking-tight">{data.total.toLocaleString('es-MX')}</p>
              <p className="mt-1 text-[13px] text-muted">clics en tu mini web</p>
            </div>
            {change !== null && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${change >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-danger'}`}>{change >= 0 ? '+' : ''}{change}% vs. periodo anterior</span>}
          </div>
          {groups[0] && <p className="rounded-2xl bg-primary-soft px-4 py-3 text-[14px] font-semibold text-primary">{headline(groups[0], range)}</p>}
          {!compact && data.total > 0 && <BarChart data={data.daily.map(d => d.count)} height={90} labels={data.daily.length <= 7 ? data.daily.map(d => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][new Date(`${d.date}T12:00:00`).getDay()]!) : undefined} />}
          {data.targets.length ? (
            <ul className="flex flex-col gap-2.5">
              {data.targets.slice(0, compact ? 5 : 20).map(t => (
                <li key={t.target} className="flex items-center gap-3">
                  <BrandIcon brand={brandOf(t.target)} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2 text-[13px]"><span className="truncate font-medium">{t.label}</span><b className="tabular-nums">{t.count.toLocaleString('es-MX')}</b></span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-primary" style={{ width: `${(t.count / max) * 100}%` }} /></span>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Aún no hay clics {range === 'week' ? 'esta semana' : 'en este periodo'}. Cuando tus clientes toquen tus redes, promociones o WiFi, aparecerán aquí.</p>}
        </>
      )}

      <div className="flex flex-col gap-2.5 rounded-2xl border border-line p-3.5">
        <div className="flex items-center gap-2"><Icon name="summarize" size={20} className="text-primary" /><b className="text-[14px]">Reporte del mes</b></div>
        <p className="text-xs text-muted">Escaneos, clics por botón, calificaciones, opiniones salvadas y reseñas de Google del mes, listo para descargar.</p>
        <select value={month} onChange={e => setMonth(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-primary">
          {months.map(m => <option key={m} value={m}>{monthLabel(m).replace(/^./, c => c.toUpperCase())}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon="picture_as_pdf" loading={busy === 'pdf'} disabled={!!busy} onClick={() => download('pdf')}>PDF</Button>
          <Button variant="secondary" icon="table_view" loading={busy === 'xlsx'} disabled={!!busy} onClick={() => download('xlsx')}>Excel</Button>
        </div>
      </div>
    </div>
  )
}
