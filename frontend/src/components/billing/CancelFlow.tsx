import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../ui'
import { cancelPlan, cancelStats, checkoutPlan, resumePlan, whatsappLink, type CancelReason } from '../../api/app'

type Step = 'stay' | 'why' | 'save' | 'confirm' | 'bye'
const REASONS: { key: CancelReason; icon: string; label: string }[] = [
  { key: 'caro', icon: 'payments', label: 'Es muy caro' },
  { key: 'no_uso', icon: 'hourglass_empty', label: 'No lo uso lo suficiente' },
  { key: 'problemas', icon: 'build', label: 'Tuve problemas o no funciona bien' },
  { key: 'cerre', icon: 'storefront', label: 'Cerré o vendí mi negocio' },
  { key: 'otro_servicio', icon: 'swap_horiz', label: 'Me cambio a otro servicio' },
  { key: 'otro', icon: 'more_horiz', label: 'Otro motivo' },
]
const longDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
const money = (n: number) => `$${n.toLocaleString('es-MX')}`

/**
 * Cancelar con el estilo de ClipCard: lo que pierde, por qué se va, una respuesta según el motivo (oferta anual, ideas
 * o soporte), confirmar y despedida con opción de reactivar. Pantalla completa con pasos animados.
 */
export function CancelFlow({ plan, renewal, offer, onClose, onDone }: {
  plan: 'Máster' | 'Plus'; renewal: string | null; offer: { price: number; discount: number }; onClose: () => void; onDone: () => void
}) {
  const [step, setStep] = useState<Step>('stay')
  const [back, setBack] = useState(false)
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [comment, setComment] = useState('')
  const [stats, setStats] = useState<{ scans: number; toGoogle: number; saved: number; cards: number } | null>(null)
  const [busy, setBusy] = useState<'cancel' | 'annual' | 'resume' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [until, setUntil] = useState<string | null>(renewal)
  useEffect(() => { cancelStats().then(setStats).catch(() => {}) }, [])
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [])

  const go = (s: Step, isBack = false) => { setBack(isBack); setError(null); setStep(s) }
  const monthly = plan === 'Plus' ? 599 : 299
  const steps: Step[] = ['stay', 'why', 'save', 'confirm']
  const idx = steps.indexOf(step)
  const until_ = until ? longDay(until) : 'el fin de tu periodo'

  const annual = async () => {
    setBusy('annual'); setError(null)
    try { window.location.href = (await checkoutPlan(plan, undefined, true)).url } catch (e) { setError((e as Error).message); setBusy(null) }
  }
  const cancel = async () => {
    setBusy('cancel'); setError(null)
    try { const r = await cancelPlan(reason ?? undefined, comment.trim()); if (r.until) setUntil(r.until); go('bye'); onDone() } catch (e) { setError((e as Error).message) }
    setBusy(null)
  }
  const resume = async () => {
    setBusy('resume'); setError(null)
    try { await resumePlan(); onDone(); onClose() } catch (e) { setError((e as Error).message) }
    setBusy(null)
  }
  const afterWhy = () => go(reason === 'caro' || reason === 'no_uso' || reason === 'problemas' ? 'save' : 'confirm')

  const Offer = (
    <div className="flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-[#FFF7E6] via-[#FFF1EC] to-[#FFEFF5] p-5 text-left ring-1 ring-[#FED7AA]">
      <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[#C2410C]"><Icon name="redeem" size={18} />Oferta solo para ti</p>
      <p className="text-[22px] font-bold leading-tight">{offer.discount}% de descuento<br />en el plan anual</p>
      <p className="text-[15px] text-muted">Un año de Clip{plan} por <b className="text-ink">{money(offer.price)}</b> <s>{money(monthly * 12)}</s>. Equivale a {money(Math.round(offer.price / 12))} al mes. Se cobra el año de una vez.</p>
      <button type="button" onClick={annual} disabled={!!busy} className="press h-13 min-h-[52px] cursor-pointer rounded-2xl bg-[#EA580C] text-[16px] font-semibold text-white shadow-lg shadow-orange-500/30 disabled:opacity-60">{busy === 'annual' ? 'Abriendo pago seguro…' : 'Quiero el plan anual'}</button>
    </div>
  )

  const primary = 'press flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-[16px] font-semibold text-white disabled:opacity-60'
  const quiet = 'flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl px-4 text-[15px] font-semibold text-muted hover:bg-surface'

  return createPortal(
    <div className="fixed inset-0 z-[80] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Cancelar suscripción">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4">
        {step !== 'stay' && step !== 'bye'
          ? <button type="button" onClick={() => go(step === 'confirm' && !(reason === 'caro' || reason === 'no_uso' || reason === 'problemas') ? 'why' : steps[Math.max(0, idx - 1)], true)} className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-surface" aria-label="Atrás"><Icon name="arrow_back" size={22} /></button>
          : <span className="size-10" />}
        {step !== 'bye' && (
          <div className="flex flex-1 justify-center gap-1.5">
            {steps.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-all duration-500 ${i <= idx ? 'w-8 bg-primary' : 'w-4 bg-line'}`} />)}
          </div>
        )}
        <button type="button" onClick={onClose} className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-surface" aria-label="Cerrar"><Icon name="close" size={22} /></button>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div key={step} className="anim-step mx-auto flex min-h-full max-w-md flex-col gap-5 px-5 pb-8 pt-4" style={{ ['--sx' as string]: back ? '-28px' : '28px' }}>
          {step === 'stay' && <>
            <div className="text-center">
              <div className="anim-pop mx-auto grid size-20 place-items-center rounded-full bg-gradient-to-br from-[#2F5BFF] to-[#7C3AED] text-white shadow-xl shadow-primary/30"><Icon name="favorite" size={38} fill /></div>
              <h1 className="mt-5 text-[26px] font-bold leading-tight">¿Seguro que quieres irte?</h1>
              <p className="mt-2 text-[15px] text-muted">Esto es lo que ClipCard hizo por tu negocio en los últimos 30 días:</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[[stats?.scans, 'veces usaron tus tarjetas', 'nfc'], [stats?.toGoogle, 'clientes enviados a Google', 'star'], [stats?.saved, 'quejas que no llegaron a Google', 'shield']].map(([v, l, ic], i) => (
                <div key={i} className="anim-fade-up flex flex-col items-center gap-1 rounded-2xl bg-surface p-3 text-center" style={{ ['--d' as string]: `${0.1 + i * 0.08}s` }}>
                  <Icon name={ic as string} size={20} className="text-primary" />
                  <b className="text-[24px] leading-none">{v ?? '…'}</b>
                  <span className="text-[11px] leading-tight text-muted">{l}</span>
                </div>
              ))}
            </div>
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-danger">Si cancelas, a partir del {until_} {stats?.cards === 1 ? 'tu ClipCard deja' : 'tus ClipCards dejan'} de funcionar y tus clientes ya no verán tu mini web.</p>
            <div className="mt-auto flex flex-col gap-2">
              <button type="button" onClick={onClose} className={primary}>Me quedo</button>
              <button type="button" onClick={() => go('why')} className={quiet}>Continuar con la cancelación</button>
            </div>
          </>}

          {step === 'why' && <>
            <div><h1 className="text-[26px] font-bold leading-tight">¿Por qué te vas?</h1><p className="mt-1 text-[15px] text-muted">Tu respuesta nos ayuda a mejorar.</p></div>
            <div className="flex flex-col gap-2">
              {REASONS.map((r, i) => (
                <button key={r.key} type="button" onClick={() => setReason(r.key)} aria-pressed={reason === r.key}
                  className={`anim-fade-up flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${reason === r.key ? 'border-primary bg-primary-soft' : 'border-line bg-white hover:bg-surface'}`} style={{ ['--d' as string]: `${i * 0.04}s` }}>
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${reason === r.key ? 'bg-primary text-white' : 'bg-surface text-muted'}`}><Icon name={r.icon} size={21} /></span>
                  <span className="flex-1 text-[15px] font-semibold">{r.label}</span>
                  <span className={`grid size-6 place-items-center rounded-full border-2 transition-all ${reason === r.key ? 'border-primary bg-primary text-white' : 'border-line'}`}>{reason === r.key && <Icon name="check" size={14} />}</span>
                </button>
              ))}
            </div>
            {reason && <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={500} rows={3} placeholder={reason === 'otro' ? 'Cuéntanos por qué te vas' : 'Algo más que quieras contarnos (opcional)'}
              className="anim-fade-up rounded-2xl border border-line p-4 text-[15px] outline-none focus:border-primary" />}
            <div className="mt-auto"><button type="button" disabled={!reason || (reason === 'otro' && !comment.trim())} onClick={afterWhy} className={primary}>Continuar</button></div>
          </>}

          {step === 'save' && <>
            {reason === 'caro' && <>
              <div><h1 className="text-[26px] font-bold leading-tight">Te entendemos 💛</h1><p className="mt-1 text-[15px] text-muted">Por eso tenemos algo especial para que te quedes:</p></div>
              {Offer}
            </>}
            {reason === 'no_uso' && <>
              <div><h1 className="text-[26px] font-bold leading-tight">Sácale más provecho</h1><p className="mt-1 text-[15px] text-muted">Los negocios que más resultados tienen hacen esto:</p></div>
              {[['point_of_sale', 'Ponla en la caja o en cada mesa', 'Donde el cliente espera, la toca sin pensarlo.'], ['star', 'Activa la encuesta de reseñas', 'Las de 4 y 5 estrellas van a Google; las quejas te llegan en privado.'], ['wifi', 'Comparte tu WiFi con la tarjeta', 'Es lo que más tocan tus clientes.']].map(([ic, t, d], i) => (
                <div key={t} className="anim-fade-up flex gap-3 rounded-2xl bg-surface p-4" style={{ ['--d' as string]: `${i * 0.08}s` }}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-primary"><Icon name={ic} size={21} /></span>
                  <div><p className="text-[15px] font-semibold">{t}</p><p className="text-[13px] text-muted">{d}</p></div>
                </div>
              ))}
              <a href={whatsappLink('Hola, quiero que un asesor me ayude a sacarle más provecho a mi ClipCard.')} target="_blank" rel="noreferrer" className={primary}><Icon name="support_agent" size={20} />Hablar con un asesor gratis</a>
            </>}
            {reason === 'problemas' && <>
              <div className="text-center">
                <div className="anim-pop mx-auto grid size-20 place-items-center rounded-full bg-[#E3F9E8] text-[#248A3D]"><Icon name="build" size={36} /></div>
                <h1 className="mt-5 text-[26px] font-bold leading-tight">Déjanos arreglarlo</h1>
                <p className="mt-2 text-[15px] text-muted">Cuéntanos qué pasó y lo resolvemos contigo hoy mismo por WhatsApp.</p>
              </div>
              <a href={whatsappLink(`Hola, tengo un problema con mi ClipCard${comment.trim() ? `: ${comment.trim()}` : '.'}`)} target="_blank" rel="noreferrer" className={primary}><Icon name="chat" size={20} />Hablar con soporte</a>
            </>}
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
            <div className="mt-auto"><button type="button" onClick={() => go('confirm')} className={quiet}>Cancelar de todos modos</button></div>
          </>}

          {step === 'confirm' && <>
            <div className="text-center">
              <div className="anim-pop mx-auto grid size-20 place-items-center rounded-full bg-red-50 text-danger"><Icon name="event_busy" size={36} /></div>
              <h1 className="mt-5 text-[26px] font-bold leading-tight">Confirma tu cancelación</h1>
              <p className="mt-2 text-[15px] text-muted">Tus ClipCards siguen funcionando hasta el <b className="text-ink">{until_}</b>. Después se pausan. No se te volverá a cobrar.</p>
            </div>
            <ul className="flex flex-col gap-2 rounded-2xl bg-surface p-4 text-[14px]">
              {['Puedes reactivarla antes de esa fecha con un toque', 'Tus datos y tu mini web se guardan por si regresas', 'Tus tarjetas físicas siguen siendo tuyas'].map(t => <li key={t} className="flex items-start gap-2"><Icon name="check_circle" size={18} fill className="mt-px text-[#34C759]" />{t}</li>)}
            </ul>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
            <div className="mt-auto flex flex-col gap-2">
              <button type="button" onClick={onClose} className={primary}>Mejor me quedo</button>
              <button type="button" onClick={cancel} disabled={!!busy} className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl text-[15px] font-semibold text-danger hover:bg-red-50 disabled:opacity-60">{busy === 'cancel' ? 'Cancelando…' : 'Sí, cancelar mi suscripción'}</button>
            </div>
          </>}

          {step === 'bye' && <>
            <div className="text-center">
              <div className="anim-pop mx-auto grid size-24 place-items-center rounded-full bg-surface text-[52px]">😢</div>
              <h1 className="mt-5 text-[28px] font-bold leading-tight">¡Qué pena que te vas!</h1>
              <p className="mt-2 text-[15px] text-muted">Tu suscripción quedó cancelada. Todo sigue funcionando hasta el {until_}. Antes de irte, tenemos algo para ti:</p>
            </div>
            {Offer}
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
            <div className="mt-auto flex flex-col gap-2">
              <button type="button" onClick={resume} disabled={!!busy} className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line text-[15px] font-semibold text-primary disabled:opacity-60"><Icon name="undo" size={18} />{busy === 'resume' ? 'Reactivando…' : 'Me arrepentí, reactivar'}</button>
              <button type="button" onClick={onClose} className={quiet}>Cerrar</button>
            </div>
          </>}
        </div>
      </main>
    </div>,
    document.body,
  )
}
