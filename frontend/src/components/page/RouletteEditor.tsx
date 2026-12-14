import { Icon } from '../ui'
import type { RouletteConfig, RouletteFrequency } from '../../api/types'

export const FREQ_LABEL: Record<RouletteFrequency, string> = { day: '1 vez al día', week: '1 vez a la semana', month: '1 vez al mes', once: 'Solo 1 vez' }
const AFTER: [number, string][] = [[0, 'El mismo día'], [1, 'Al día siguiente'], [2, 'En 2 días']]
const DAYS = [1, 3, 7, 15]
const COLORS = ['#7C3AED', '#F59E0B', '#10B981', '#EF4444', '#3B82F6', '#EC4899', '#14B8A6', '#F97316']

/** Ruleta de premios: el negocio elige premios, la probabilidad de cada uno y cada cuánto puede girar un cliente. */
export function RouletteEditor({ value, onChange }: { value: RouletteConfig; onChange: (v: RouletteConfig) => void }) {
  const prizes = value.prizes
  const total = prizes.reduce((a, p) => a + (p.chance || 0), 0)
  const rest = Math.max(0, 100 - total)
  const after = value.redeemAfter ?? 1
  const days = value.redeemDays ?? 3
  const set = (i: number, patch: Partial<RouletteConfig['prizes'][number]>) => onChange({ ...value, prizes: prizes.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted">Tus clientes giran la ruleta desde tu mini web y, si ganan, les sale un folio para canjear su premio en tu negocio.</p>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold">¿Cada cuánto puede girar un cliente?</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(FREQ_LABEL) as RouletteFrequency[]).map(f => (
            <button key={f} type="button" onClick={() => onChange({ ...value, frequency: f })}
              className={`cursor-pointer rounded-xl border py-2.5 text-[13px] font-semibold ${value.frequency === f ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>{FREQ_LABEL[f]}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold">¿Desde cuándo puede canjear su premio?</p>
        <div className="grid grid-cols-3 gap-2">
          {AFTER.map(([n, l]) => (
            <button key={n} type="button" onClick={() => onChange({ ...value, redeemAfter: n })}
              className={`cursor-pointer rounded-xl border py-2.5 text-[13px] font-semibold ${after === n ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>{l}</button>
          ))}
        </div>
        <p className="mb-1.5 mt-3 text-[13px] font-semibold">¿Cuántos días tiene para canjearlo?</p>
        <div className="grid grid-cols-4 gap-2">
          {DAYS.map(n => (
            <button key={n} type="button" onClick={() => onChange({ ...value, redeemDays: n })}
              className={`cursor-pointer rounded-xl border py-2.5 text-[13px] font-semibold ${days === n ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>{n} {n === 1 ? 'día' : 'días'}</button>
          ))}
        </div>
        <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-[13px] text-muted">
          Si alguien gana hoy, lo canjea {after === 0 ? 'desde hoy' : after === 1 ? 'desde mañana' : `en ${after} días`} y {days === 1 ? 'solo ese día' : `durante ${days} días`}.{after > 0 && ' Así regresa a tu negocio (y seguro consume algo más o viene acompañado).'}
        </p>
      </div>
      <div>
        <div className="mb-1.5 flex items-end justify-between"><p className="text-[13px] font-semibold">Premios</p><p className="text-[12px] text-muted">Probabilidad de ganar</p></div>
        <div className="flex flex-col gap-2">
          {prizes.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="size-3 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
              <input className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-primary" placeholder="Ej. Postre gratis" maxLength={40}
                value={p.label} onChange={e => set(i, { label: e.target.value })} />
              <div className="flex h-11 w-[84px] shrink-0 items-center rounded-xl border border-line bg-white pr-2 focus-within:border-primary">
                <input className="w-full min-w-0 bg-transparent px-2 text-right text-[15px] tabular-nums outline-none" inputMode="numeric" value={p.chance || ''} placeholder="0"
                  onChange={e => set(i, { chance: Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0) })} />
                <span className="text-[13px] text-muted">%</span>
              </div>
              <button type="button" aria-label="Quitar premio" onClick={() => onChange({ ...value, prizes: prizes.filter((_, j) => j !== i) })} className="press grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface"><Icon name="close" size={18} /></button>
            </div>
          ))}
        </div>
        {prizes.length < 7 && (
          <button type="button" onClick={() => onChange({ ...value, prizes: [...prizes, { label: '', chance: 10 }] })} className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[13px] font-semibold text-primary"><Icon name="add" size={18} />Agregar premio</button>
        )}
        <p className={`mt-3 rounded-xl px-3 py-2 text-[13px] ${total > 100 ? 'bg-red-50 text-danger' : 'bg-surface text-muted'}`}>
          {total > 100 ? `Las probabilidades suman ${total}%: bájalas a 100% o menos.` : rest > 0 ? `El ${rest}% restante cae en "Sigue intentando".` : 'Todos los giros ganan algo.'}
        </p>
      </div>
    </div>
  )
}
