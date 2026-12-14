import { useEffect, useState } from 'react'
import { holdNfc } from '../../api/admin'
import { Link } from 'react-router-dom'
import { BrandIcon, Button, Icon, Input } from '../ui'
import { type PlateInput, vendorActivate, vendorCard, vendorFixChip, vendorOnboard, vendorImages, vendorPlaces, vendorSocial, vendorUpload, type OnboardResult, type PayMethod, type VendorCard, type VendorPlan } from '../../api/vendor'
import type { PageInput } from '../../api/types'
import { PageEditor } from '../page/PageEditor'
import { ChipCheck } from './ChipCheck'
import { CustomerAccess } from './CustomerAccess'
import { emptyPlate, LinkPlate, PlatePicker } from './PlatePicker'
import { PlatePreview } from './PlatePreview'
import { emptyPage, pageError, type BusinessHit } from '../page/pageModel'

// El vendedor usa el mismo editor que el cliente: misma búsqueda de Google (con categoría y redes automáticas).
const searchGoogle = async (q: string, zona = ''): Promise<BusinessHit[]> =>
  (await vendorPlaces(q, zona)).map(p => ({ name: p.name, address: p.address, category: p.category || undefined, url: p.reviewUrl, placeId: p.placeId, rating: p.rating, website: p.website, phone: p.phone }))

const OPTIONS: { plan: VendorPlan; title: string; text: string; icon: 'wifi' | 'web' }[] = [
  { plan: 'Máster', title: 'ClipMáster', text: 'Mini web: reseñas, redes, WiFi, menú y promociones.', icon: 'web' },
]
const label = (p: string | null) => (p ? `Clip${p}` : '')

/** "TC-0024 · ID U7GNES": el número del lote y el ID impreso en la tarjeta. */
function CardTitle({ card, publicId }: { card: VendorCard | null; publicId: string }) {
  return (
    <p className="text-center text-sm text-muted">
      Tarjeta <b className="text-ink">{card?.id ?? '…'}</b> · ID <b className="font-mono tracking-wide text-ink">{card?.publicId ?? publicId}</b>
      {card?.plan ? <> · <b className="text-ink">{label(card.plan)}</b></> : null}
    </p>
  )
}

/** Asistente "Activar la tarjeta": negocio → cobro → listo. Siempre sin cuenta: el dueño la vincula después con su ID y clave. */
function Onboard({ card, onBack }: { card: VendorCard; onBack: () => void }) {
  const [step, setStep] = useState(0)
  const [page, setPage] = useState<PageInput>(emptyPage(''))
  // El WiFi va en una placa aparte (opcional, incluida en la venta).
  const [plate, setPlate] = useState<PlateInput>(emptyPlate)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<OnboardResult | null>(null)
  // Cobro al negocio: precio del plan (lo fija el admin), editable si hubo descuento; efectivo, transferencia o gratis (cortesía).
  const listPrice = card.prices?.[card.plan ?? ''] ?? 0
  const [amount, setAmount] = useState(String(listPrice))
  const [method, setMethod] = useState<PayMethod>('efectivo')
  const free = method === 'gratis'
  const [reference, setReference] = useState('')

  const configError = pageError(page) ?? (plate.publicId && !plate.ssid.trim() ? 'Escribe el nombre de la red WiFi de la placa.' : null)

  const finish = async () => {
    setBusy(true); setError(null)
    try {
      const config = { page, ...(plate.publicId ? { plate: { ...plate, ssid: plate.ssid.trim(), password: plate.password || undefined } } : {}) }
      const payment = { method, amount: free ? 0 : Number(amount) || 0, reference: free ? undefined : reference.trim() || undefined }
      setDone(await vendorOnboard(card.publicId, { withoutAccount: true, ...config, payment }))
      navigator.vibrate?.(80)
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  if (done) {
    return (
      <div className="flex w-full flex-col items-center gap-4 text-center">
        <div className="anim-pop grid size-20 place-items-center rounded-full bg-[#34C759] text-white shadow-lg shadow-emerald-500/30"><Icon name="check" size={44} /></div>
        <div>
          <h2 className="text-[22px] font-bold">¡Tarjeta lista!</h2>
          <p className="mt-1 text-sm text-muted">Ya funciona al tocarla. Dale al dueño su ID y su clave para que la agregue a su cuenta cuando quiera.</p>
        </div>
        {done.sale.method === 'gratis'
          ? <p className="w-full rounded-2xl bg-emerald-50 p-3 text-center text-[14px] font-semibold text-emerald-700">Entregada gratis (cortesía)</p>
          : <div className="grid w-full grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-surface p-3"><p className="text-[12px] text-muted">Cobraste</p><b className="text-[20px]">${done.sale.price}</b><p className="text-[11px] text-muted">{done.sale.method}</p></div>
          <div className="rounded-2xl bg-emerald-50 p-3"><p className="text-[12px] text-emerald-700">Ganaste</p><b className="text-[20px] text-emerald-700">+${done.sale.commission}</b><p className="text-[11px] text-emerald-700">comisión</p></div>
        </div>}
        {done.plate && <div className="flex w-full flex-col gap-2 rounded-2xl bg-primary-soft p-3 text-[14px] text-primary">
          <p>Placa WiFi <b className="font-mono">{done.plate.publicId}</b> · red <b>{done.plate.ssid}</b>. Así se graba:</p>
          {done.plate.qr && <PlatePreview id={done.plate.publicId} qr={done.plate.qr} />}
        </div>}
        <CustomerAccess info={done} />
        {card.nfc !== false && <ChipCheck publicId={done.card.publicId} fix={uid => vendorFixChip(done.card.publicId, uid)} />}
        <Link to="/vendedor" className="ui-btn flex h-12 w-full items-center justify-center rounded-xl bg-primary text-[15px] font-semibold text-white">Activar otra tarjeta</Link>
      </div>
    )
  }

  const steps = ['Negocio', 'Cobro', 'Confirmar']
  return (
    <div className="flex w-full flex-col gap-4 text-left">
      <div className="flex gap-1.5">{steps.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-line'}`} />)}</div>
      <p className="text-[13px] font-semibold text-muted">Paso {step + 1} de {steps.length} · {steps[step]}</p>

      {step === 0 && (
        <div className="anim-fade-up flex flex-col gap-3">
          <div className="rounded-2xl bg-primary-soft p-4 text-[13px] text-primary">
            <p><b>Sin cuenta:</b> la dejas funcionando y al final te damos el <b>ID</b> y la <b>clave</b>. El dueño crea su cuenta cuando quiera y la agrega con esos datos.</p>
          </div>
          <PageEditor value={page} onChange={setPage} search={searchGoogle} social={vendorSocial} images={vendorImages} plan={card.plan ?? 'Máster'} upload={vendorUpload} />
          <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold"><BrandIcon brand="wifi" size={24} />Placa WiFi <span className="text-[12px] font-normal text-muted">(opcional, va incluida)</span></p>
            <p className="text-[12px] text-muted">Elige una de tus placas y pon el WiFi del negocio. Al escanearla, el celular se conecta solo.</p>
            <PlatePicker value={plate} onChange={setPlate} />
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="anim-fade-up flex flex-col gap-3">
          <div className="rounded-2xl bg-surface p-4 text-center">
            <p className="text-[13px] text-muted">{free ? 'Entrega sin costo' : 'Cobra al negocio'} · {label(card.plan)}</p>
            {free ? <p className="anim-pop mt-1 text-[40px] font-bold tracking-[-0.02em] text-[#34C759]">Gratis</p> : <>
            <div className="mt-1 flex items-center justify-center gap-1">
              <span className="text-[30px] font-bold text-muted">$</span>
              <input value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} inputMode="numeric" aria-label="Monto cobrado"
                className="w-36 bg-transparent text-center text-[40px] font-bold tracking-[-0.02em] outline-none" />
            </div>
            {Number(amount) !== listPrice && <button type="button" onClick={() => setAmount(String(listPrice))} className="cursor-pointer text-[12px] font-semibold text-primary">Usar precio de lista (${listPrice})</button>}
            </>}
          </div>
          <p className="text-[13px] font-semibold text-muted">¿Cómo te pagó?</p>
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Forma de pago">
            {([['efectivo', 'Efectivo', 'payments'], ['transferencia', 'Transferencia', 'account_balance'], ['gratis', 'Gratis', 'redeem']] as const).map(([v, l, ic]) => (
              <button key={v} type="button" role="tab" aria-selected={method === v} onClick={() => setMethod(v)}
                className={`flex min-h-[72px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 px-0.5 py-2 text-[13px] font-semibold leading-tight transition-colors ${method === v ? 'border-primary bg-primary-soft text-primary' : 'border-transparent bg-surface text-muted'}`}><Icon name={ic} size={24} /><span className="w-full text-center text-[12px] tracking-[-0.01em] sm:text-[13px]">{l}</span></button>
            ))}
          </div>
          {method === 'transferencia' && <Input label="Referencia o folio (opcional)" value={reference} maxLength={120} onChange={e => setReference(e.target.value)} />}
          <p className="text-[12px] text-muted">{free ? 'Tarjeta de cortesía: no se cobra ni genera comisión.' : method === 'efectivo' ? 'El efectivo lo entregas después al administrador.' : 'Verifica que la transferencia ya se reflejó.'}</p>
        </div>
      )}
      {step === 2 && (
        <div className="anim-fade-up flex flex-col gap-2 rounded-2xl bg-surface p-4 text-[14px]">
          <p><span className="text-muted">Cuenta:</span> <b>sin cuenta</b> (el dueño la vincula cuando quiera)</p>
          <p><span className="text-muted">Tarjeta:</span> <b>{card.id}</b> · ID <b className="font-mono">{card.publicId}</b> · {label(card.plan)}</p>
          <p><span className="text-muted">Negocio:</span> <b>{page.name}</b></p>
          {plate.publicId && <p><span className="text-muted">Placa WiFi:</span> <b className="font-mono">{plate.publicId}</b> · red <b>{plate.ssid.trim()}</b></p>}
          <p><span className="text-muted">Cobro:</span> {free ? <b>Gratis (cortesía)</b> : <><b>${Number(amount) || 0}</b> en {method}{reference.trim() ? ` · ${reference.trim()}` : ''}</>}</p>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => (step ? setStep(step - 1) : onBack())}>{step ? 'Atrás' : 'Cancelar'}</Button>
        {step < 2
          ? <Button full onClick={() => { if (step === 0 && configError) { setError(configError); return } if (step === 1 && !free && amount === '') { setError('Escribe cuánto cobraste.'); return } setError(null); setStep(step + 1) }}>Siguiente</Button>
          : <Button full icon="check" loading={busy} onClick={finish}>Dejar lista</Button>}
      </div>
    </div>
  )
}

/** Lo que ve un vendedor al escanear o tocar una tarjeta sin activar: elige WiFi o mini web y la activa con el cliente. */
export function VendorActivate({ publicId }: { publicId: string }) {
  const [card, setCard] = useState<VendorCard | null>(null)
  const [busy, setBusy] = useState<VendorPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState(false)
  const [onboarding, setOnboarding] = useState(false)
  const [linked, setLinked] = useState<{ ssid: string; qr: string | null } | null>(null)
  useEffect(() => { vendorCard(publicId).then(setCard).catch(e => setError((e as Error).message)) }, [publicId])
  // Durante toda la entrega la tarjeta está junto al celular: se retiene el NFC para que no se abra sola.
  useEffect(() => holdNfc(), [])

  async function pick(plan: VendorPlan) {
    setBusy(plan); setError(null)
    try { setCard(await vendorActivate(publicId, plan)); setChosen(true); navigator.vibrate?.(60) } catch (e) { setError((e as Error).message) }
    setBusy(null)
  }

  // Una placa WiFi no se vende sola: se liga a uno de sus negocios.
  if (card?.product === 'Placa') return (
    <div className="flex w-full flex-col items-center gap-3">
      <CardTitle card={card} publicId={publicId} />
      {linked
        ? <>
          <div className="anim-pop grid size-16 place-items-center rounded-full bg-[#34C759] text-white"><Icon name="check" size={36} /></div>
          <h2 className="text-xl font-bold">Placa lista</h2>
          <p className="text-center text-sm text-muted">Al escanearla se conecta a <b>{linked.ssid}</b>, sin internet. Así se graba:</p>
          {linked.qr && <div className="w-full"><PlatePreview id={card.publicId} qr={linked.qr} /></div>}
          <Link to="/vendedor" className="ui-btn flex h-12 w-full items-center justify-center rounded-xl bg-primary text-[15px] font-semibold text-white">Volver</Link>
        </>
        : card.canActivate
          ? <>
            <h2 className="text-xl font-bold">Ligar placa WiFi</h2>
            <p className="text-center text-sm text-muted">Elige el negocio y pon su WiFi. Va incluida: no se cobra aparte.</p>
            <LinkPlate plate={card.publicId} onDone={r => setLinked(r)} />
          </>
          : <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-800">{card.problem}</p>}
    </div>
  )

  if (onboarding && card) return <><CardTitle card={card} publicId={publicId} /><Onboard card={card} onBack={() => setOnboarding(false)} /></>

  if (chosen && card) return (
    <div className="flex w-full flex-col items-center gap-3">
      <CardTitle card={card} publicId={publicId} />
      <div className="anim-pop grid size-16 place-items-center rounded-full bg-primary-soft text-primary"><Icon name={'web'} size={32} /></div>
      <h2 className="text-xl font-bold">Lista para {label(card.plan)}</h2>
      <p className="text-center text-sm text-muted">Configura su negocio, cobra y déjala funcionando. El dueño la agrega a su cuenta cuando quiera.</p>
      <Button full size="lg" icon="arrow_forward" onClick={() => setOnboarding(true)}>Activar la tarjeta</Button>
      <button type="button" onClick={() => setChosen(false)} className="press cursor-pointer text-[13px] font-semibold text-muted">Cambiar plan</button>
    </div>
  )

  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <CardTitle card={card} publicId={publicId} />
      {card && !card.canActivate && <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-800">{card.problem}</p>}
      {(!card || card.canActivate) && OPTIONS.map(o => (
        <button key={o.plan} type="button" disabled={!card || !!busy} onClick={() => pick(o.plan)}
          className={`press flex min-h-[76px] cursor-pointer items-center gap-4 rounded-2xl p-4 disabled:opacity-60 ${card?.plan === o.plan ? 'bg-primary-soft ring-2 ring-primary/40' : 'bg-surface'}`}>
          {o.icon === 'wifi' ? <BrandIcon brand="wifi" size={40} /> : <span className="grid size-10 place-items-center rounded-full bg-violet-100 text-violet-600"><Icon name="web" size={24} /></span>}
          <span className="min-w-0 flex-1"><b className="block text-[16px]">{o.title}</b><span className="text-[13px] text-muted">{o.text}</span></span>
          <Icon name={busy === o.plan ? 'progress_activity' : 'chevron_right'} size={22} className={busy === o.plan ? 'animate-spin text-primary' : 'text-muted'} />
        </button>
      ))}
      {error && <p className="text-center text-[13px] font-semibold text-danger">{error}</p>}
    </div>
  )
}
