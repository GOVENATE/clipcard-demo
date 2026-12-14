import { useState } from 'react'
import { Icon } from '../ui'
import { checkoutPlan, resumePlan, type Summary } from '../../api/app'
import { CancelFlow } from './CancelFlow'

const longDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

/** Mi suscripción: plan, próximo cobro y cancelar cuando quiera; al cancelar, una oferta anual para quedarse. */
export function MySubscription({ billing, onChange }: { billing: NonNullable<Summary['billing']>; onChange: () => void }) {
  const sub = billing.subscription!
  const offer = billing.annualOffer ?? { price: 2499, discount: 30 }
  const monthly = sub.plan === 'Plus' ? 599 : 299
  const ended = sub.status === 'Cancelada'
  const pending = sub.status === 'Por cancelar' || ended
  const [flow, setFlow] = useState(false)
  const [busy, setBusy] = useState<'resume' | 'annual' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const resume = async () => {
    setBusy('resume'); setError(null)
    try { await resumePlan(); onChange() } catch (e) { setError((e as Error).message) }
    setBusy(null)
  }
  const annual = async () => {
    setBusy('annual'); setError(null)
    try { window.location.href = (await checkoutPlan(sub.plan === 'Plus' ? 'Plus' : 'Máster', undefined, true)).url } catch (e) { setError((e as Error).message); setBusy(null) }
  }
  const Offer = (
    <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-br from-[#FFF7E6] to-[#FFEFF5] p-4 text-left">
      <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wide text-[#C2410C]"><Icon name="redeem" size={18} />Oferta solo para ti</p>
      <p className="text-[17px] font-semibold">{offer.discount}% de descuento en el plan anual</p>
      <p className="text-[14px] text-muted">Un año completo de Clip{sub.plan} por <b className="text-ink">${offer.price.toLocaleString('es-MX')}</b> en vez de <s>${(monthly * 12).toLocaleString('es-MX')}</s>. Se cobra el año de una vez y te olvidas de pagos.</p>
      <button type="button" onClick={annual} disabled={!!busy} className="ui-btn h-12 cursor-pointer bg-[#EA580C] text-[16px] text-white disabled:opacity-60">{busy === 'annual' ? 'Abriendo pago seguro…' : 'Quiero el plan anual'}</button>
    </div>
  )
  return (
    <section className="anim-fade-up flex flex-col gap-3 rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03]">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary-soft text-primary"><Icon name="workspace_premium" size={22} /></span>
        <div className="flex-1">
          <p className="text-[17px] font-semibold">Mi suscripción · Clip{sub.plan}{sub.annual ? ' anual' : ''}</p>
          <p className="text-[13px] text-muted">{ended ? 'Cancelada. Regresa cuando quieras con la oferta de abajo.' : pending ? `Se cancela el ${sub.renewal ? longDay(sub.renewal) : 'fin del periodo'}. Hasta entonces todo sigue funcionando.`
            : sub.status === 'Prueba' ? `Mes gratis · primer cobro el ${sub.renewal ? longDay(sub.renewal) : 'fin de la prueba'}`
            : `Próximo cobro el ${sub.renewal ? longDay(sub.renewal) : '-'}`}</p>
        </div>
      </div>
      {pending && !sub.annual && Offer}
      {sub.status === 'Por cancelar' && (
        <button type="button" onClick={resume} disabled={!!busy} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-[15px] font-semibold text-primary disabled:opacity-60"><Icon name="undo" size={18} />{busy === 'resume' ? 'Reactivando…' : 'Reactivar mi suscripción'}</button>
      )}
      {!pending && <button type="button" onClick={() => setFlow(true)} className="cursor-pointer self-start text-[14px] font-semibold text-muted hover:text-danger">Cancelar suscripción</button>}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
      {flow && <CancelFlow plan={sub.plan === 'Plus' ? 'Plus' : 'Máster'} renewal={sub.renewal} offer={offer} onClose={() => setFlow(false)} onDone={onChange} />}
    </section>
  )
}
