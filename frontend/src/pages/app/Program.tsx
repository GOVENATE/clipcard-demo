import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Icon, Input, Loading, Modal } from '../../components/ui'
import { ApiError } from '../../api/client'
import { myCards, myPages, myWifi, searchPlaces, setupCard, updateMyCard, type MyCard, type Place } from '../../api/app'
import type { BusinessPage, Destination, WifiNetwork } from '../../api/types'
import { WifiPicker } from '../../components/page/WifiPicker'
import { DESTS, buildUrl } from './destinations'
import { SetupByPlan } from './SetupByPlan'

const STEPS = ['Vincular', 'Destino', 'Negocio', 'Nombre']

/** Una tarjeta que ya trae su plan no pregunta el destino: va a la mini página (o al WiFi directo si ya se configuró así). */
const presetDest = (c: { plan: string | null; lockedDestination: Destination | null; destination?: Destination | null } | null): Destination | null =>
  !c?.plan ? null : c.destination === 'WiFi' ? 'WiFi' : 'Mini página'

// Asistente para programar una ClipCard: vincularla (serie + código), elegir a dónde lleva y ponerle nombre.
export default function Program() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const serie = (params.get('serie') ?? '').toUpperCase()
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState(0)
  const [card, setCard] = useState<MyCard | null>(null)
  const [code, setCode] = useState('')
  const [dest, setDest] = useState<Destination | null>(null)
  const [value, setValue] = useState('')
  const [business, setBusiness] = useState('')
  const [term, setTerm] = useState('')
  const [zona, setZona] = useState('')
  const [places, setPlaces] = useState<Place[] | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [manual, setManual] = useState(false)
  const [name, setName] = useState('')
  const [wifiPass, setWifiPass] = useState('')
  const [wifiNet, setWifiNet] = useState<number | null>(null)
  const [wifiNets, setWifiNets] = useState<WifiNetwork[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<MyCard | null>(null)
  const [pages, setPages] = useState<BusinessPage[]>([])
  const [pageId, setPageId] = useState<number | null>(null)

  useEffect(() => { myWifi().then(setWifiNets).catch(() => {}) }, [])
  useEffect(() => { myPages().then(p => { setPages(p); if (p.length === 1) setPageId(id => id ?? p[0].id) }).catch(() => {}) }, [])

  // Si la serie ya es de esta cuenta (viene de "Sin configurar" o "Cambiar destino"), se salta el paso de vincular.
  useEffect(() => {
    if (!serie) { setLoading(false); return }
    myCards().then(list => {
      const mine = list.find(c => c.publicId === serie)
      // Aún no es suya: primero se activa con la clave que le llega por WhatsApp.
      if (!mine) { navigate(`/app/activar/${encodeURIComponent(serie)}`, { replace: true }); return }
      if (mine) {
        setCard(mine); setStep(presetDest(mine) ? 2 : 1)
        if (presetDest(mine)) setDest(presetDest(mine))
        if (mine.pageId) { setDest('Mini página'); setPageId(mine.pageId); setName(mine.name ?? '') }
        else if (mine.destination === 'WiFi') { setDest('WiFi'); setName(mine.name ?? ''); setBusiness(mine.business ?? ''); setValue(mine.wifiSsid ?? ''); setWifiPass(mine.wifiPassword ?? ''); setWifiNet(mine.wifiNetworkId) }
        else if (mine.destination) {
          setDest(mine.destination); setName(mine.name ?? ''); setBusiness(mine.business ?? '')
          if (mine.destination === 'Google Reviews') { setManual(true); setValue(mine.destinationUrl ?? '') }
          else setValue(mine.destinationUrl ?? '')
        }
      }
    }).catch(() => {}).finally(() => setLoading(false))
  }, [serie]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />
  // Tarjeta con plan: una sola pantalla según lo que incluye (WiFi o mini web), sin elegir destino.
  if (card && card.plan && !done) return <SetupByPlan card={card} />

  const editing = !!card?.destinationUrl || !!card?.pageId || !!card?.wifiSsid
  const preset = presetDest(card)
  // Pasos que ve el cliente: con la tarjeta ya configurada se salta el de destino.
  const visible = STEPS.map((_, i) => i).filter(i => !(preset && i === 1))
  const pos = visible.indexOf(step)
  const prevStep = () => visible[Math.max(0, pos - 1)]
  const firstStep = editing || (serie && card) ? visible[1] : 0
  const isGoogle = dest === 'Google Reviews'
  const isPage = dest === 'Mini página'
  const isWifi = dest === 'WiFi'
  const chosenPage = pages.find(p => p.id === pageId)
  const url = !dest ? null : isWifi ? (value.trim() ? `wifi:${value.trim()}` : null) : isPage ? (chosenPage ? `page:${chosenPage.id}` : null) : isGoogle && place && !manual ? place.reviewUrl : buildUrl(isGoogle ? 'URL personalizada' : dest, value)
  const businessName = isPage ? chosenPage?.name ?? '' : isGoogle && place && !manual ? place.name : business.trim()
  const canNext = [!!card, !!dest, !!url, name.trim().length > 0][step]

  // Paso 1: el ID impreso de la tarjeta. La clave se obtiene y se escribe en la pantalla de activar.
  const cardId = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  function claim(e?: FormEvent) {
    e?.preventDefault()
    if (cardId.length < 4) { setError('Escribe el ID que viene impreso en tu tarjeta.'); return }
    navigate(`/app/activar/${cardId}`)
  }

  async function search(e?: FormEvent) {
    e?.preventDefault()
    if (term.trim().length < 2) return
    setError(null); setBusy(true); setPlace(null)
    try {
      setPlaces(await searchPlaces(term.trim(), zona))
    } catch (err) {
      setPlaces(null)
      if (err instanceof ApiError && err.code === 'no_key') setManual(true)
      setError((err as Error).message)
    } finally { setBusy(false) }
  }

  async function finish() {
    if (!card || !dest || !url) return
    setError(null); setBusy(true)
    const input = isPage
      ? { name: name.trim(), destination: dest, pageId: chosenPage!.id, business: businessName || undefined }
      : isWifi
        ? { name: name.trim(), destination: dest, ...(wifiNet ? { wifiNetworkId: wifiNet } : { wifiSsid: value.trim(), wifiPassword: wifiPass || undefined }), business: businessName || undefined }
        : { name: name.trim(), destination: dest, destinationUrl: url, business: businessName || undefined, placeId: isGoogle && place && !manual ? place.placeId : undefined }
    try {
      setDone(editing ? await updateMyCard(card.publicId, input) : await setupCard(card.publicId, input))
    } catch (err) {
      setError((err as Error).message)
    } finally { setBusy(false) }
  }

  const next = () => { setError(null); if (step === 0) void claim(); else setStep(visible[pos + 1]!) }
  const destInfo = DESTS.find(d => d.key === dest)

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="anim-fade-up overflow-hidden rounded-[28px] bg-white shadow-[0_20px_50px_-30px_rgba(0,0,0,.35)]">
        <div className="bg-black px-6 pb-5 pt-6 text-white">
          <div className="flex items-center justify-between">
            <h1 className="text-[22px] font-semibold">{editing ? (isWifi ? 'Cambiar red Wi‑Fi' : 'Cambiar destino') : 'Programar mi ClipCard'}</h1>
            <Link to="/app" className="press grid size-8 place-items-center rounded-full bg-white/15 text-white/80 hover:text-white" aria-label="Cerrar"><Icon name="close" size={18} /></Link>
          </div>
          <ol className="mt-4 flex items-center gap-2">
            {visible.map((s, i) => (
              <li key={STEPS[s]} className="flex flex-1 items-center gap-2 last:flex-none">
                <span key={`${i}-${i < pos}`} className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold transition-all duration-300 ${i < pos ? 'anim-pop bg-[#30D158]' : i === pos ? 'bg-primary ring-4 ring-primary/30' : 'bg-white/15 text-white/60'}`}>{i < pos ? <Icon name="check" size={16} /> : i + 1}</span>
                {i < visible.length - 1 && <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15"><span className="absolute inset-y-0 left-0 rounded-full bg-[#30D158] transition-[width] duration-500 ease-out" style={{ width: i < pos ? '100%' : '0%' }} /></span>}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[13px] text-white/60">Paso {pos + 1} de {visible.length} · {STEPS[step]}</p>
        </div>

        <div key={step} className="anim-fade-up flex flex-col gap-4 p-6">
          {step === 0 && (
            <form onSubmit={claim} className="flex flex-col gap-4">
              <p className="text-sm text-muted">Escribe el <b className="text-ink">ID de tu tarjeta</b>: son 6 letras y números que vienen impresos en ella. Después obtienes tu código de activación.</p>
              <Input label="ID de la tarjeta" icon="credit_card" placeholder="Ej. JSMK46" value={code} maxLength={12} autoCapitalize="characters" autoCorrect="off"
                onChange={e => { setCode(e.target.value.toUpperCase()); setError(null) }} />
              <button type="submit" hidden />
            </form>
          )}

          {step === 1 && (
            <>
              <p className="text-sm text-muted">¿A dónde llevarás a tus clientes cuando toquen la tarjeta?</p>
              <div className="grid grid-cols-3 gap-2.5">
                {/* Ya no se ofrece "solo WiFi": el WiFi va dentro de la mini web. Solo se ve si la tarjeta ya estaba así. */}
                {DESTS.filter(d => d.key !== 'WiFi' || dest === 'WiFi').map(d => (
                  <button key={d.key} type="button" onClick={() => { setDest(d.key); setPlace(null); setPlaces(null); if (d.key !== dest) setValue('') }}
                    className={`press flex cursor-pointer flex-col items-center gap-2 rounded-[18px] border-2 p-3 text-center text-[13px] font-medium transition-colors ${dest === d.key ? 'border-primary bg-primary-soft text-primary' : 'border-transparent bg-surface hover:bg-[#EBEBF0]'}`}>
                    <span className={`grid size-11 place-items-center rounded-full ${d.tone} ${dest === d.key ? 'anim-pop' : ''}`}><Icon name={d.icon} size={24} /></span>
                    {d.key}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && isPage && (
            pages.length ? (
              <>
                <p className="text-sm text-muted">Elige la página que verán al tocar o escanear esta tarjeta.</p>
                <div className="flex flex-col gap-2">
                  {pages.map(p => (
                    <button key={p.id} type="button" onClick={() => setPageId(p.id)}
                      className={`press cursor-pointer rounded-[16px] border-2 px-4 py-3 text-left ${pageId === p.id ? 'border-[#30D158] bg-green-50' : 'border-transparent bg-surface hover:bg-[#EBEBF0]'}`}>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-[13px] text-muted">{[p.sections.reviews && 'Reseñas', p.sections.links && 'Redes', p.sections.menu && 'Menú', p.sections.loyalty && 'Lealtad'].filter(Boolean).join(' · ') || 'Sin secciones activas'}</p>
                    </button>
                  ))}
                </div>
                <Link to="/app/pagina" className="self-start text-[13px] font-semibold text-primary">Editar mi página</Link>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-[16px] bg-surface p-5 text-center">
                <Icon name="web" size={32} className="text-violet-600" />
                <p className="text-sm text-muted">Aún no tienes tu mini página. Créala en un minuto y vuelve aquí.</p>
                <Link to="/app/pagina" className="ui-btn inline-flex h-11 items-center rounded-xl bg-primary px-5 text-[15px] font-semibold text-white">Crear mi página</Link>
              </div>
            )
          )}

          {step === 2 && isWifi && (
            <>
              <p className="text-sm text-muted">Elige tu red o escribe una nueva. Al tocar la tarjeta, el celular de tus clientes se conecta solo.</p>
              <WifiPicker networks={wifiNets} value={{ networkId: wifiNet, ssid: value, password: wifiPass }} onChange={w => { setWifiNet(w.networkId); setValue(w.ssid); setWifiPass(w.password); setError(null) }} />
              <Input label="Nombre del negocio (opcional)" placeholder="Ej. Cafetería Guadalajara" value={business} onChange={e => setBusiness(e.target.value)} />
            </>
          )}

          {step === 2 && destInfo && !isPage && !isWifi && (
            isGoogle && !manual ? (
              <>
                <p className="text-sm text-muted">Busca tu negocio en Google Maps para obtener el enlace directo a tus reseñas.</p>
                <form onSubmit={search} className="flex flex-col gap-2">
                  <Input placeholder="Nombre del negocio, p. ej. Starbucks" value={term} onChange={e => setTerm(e.target.value)} />
                  <div className="flex gap-2">
                    <Input className="flex-1" icon="location_on" placeholder="Zona o sucursal, p. ej. Juriquilla" value={zona} onChange={e => setZona(e.target.value)} />
                    <Button type="submit" loading={busy} className="shrink-0">Buscar</Button>
                  </div>
                </form>
                {places?.length === 0 && <p className="text-sm text-muted">No encontramos resultados en esa zona. Revisa el nombre o prueba con la colonia o ciudad.</p>}
                <div className="flex flex-col gap-2">
                  {(place ? [place] : places ?? []).map(p => (
                    <button key={p.placeId} type="button" onClick={() => setPlace(place ? null : p)}
                      className={`press cursor-pointer rounded-[16px] border-2 px-4 py-3 text-left ${place?.placeId === p.placeId ? 'border-[#30D158] bg-green-50' : 'border-transparent bg-surface hover:bg-[#EBEBF0]'}`}>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-[13px] text-muted">{p.address}</p>
                      {p.rating !== null && <p className="text-[13px] text-amber-600">★ {p.rating.toFixed(1)} <span className="text-muted">({p.reviews})</span></p>}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => { setManual(true); setError(null) }} className="self-start text-[13px] font-semibold text-primary">¿No aparece? Pega el enlace de tu negocio</button>
              </>
            ) : (
              <>
                <Input label={destInfo.label} placeholder={destInfo.placeholder} value={value} onChange={e => { setValue(e.target.value); setError(null) }}
                  error={value && !url ? 'Revisa el dato: no parece válido.' : undefined} />
                {destInfo.hint && <p className="-mt-2 text-xs text-muted">{destInfo.hint}</p>}
                <Input label="Nombre del negocio (opcional)" placeholder="Ej. Cafetería Guadalajara" value={business} onChange={e => setBusiness(e.target.value)} />
                {isGoogle && <button type="button" onClick={() => { setManual(false); setError(null) }} className="self-start text-[13px] font-semibold text-primary">Buscar mi negocio en Google</button>}
              </>
            )
          )}

          {step === 3 && (
            <>
              <Input label="Nombre para esta ClipCard" placeholder="Ej. Mesa 5, Mostrador, Mesero Luis…" value={name} maxLength={120} onChange={e => setName(e.target.value)} />
              <p className="-mt-2 text-xs text-muted">Así la identificarás en tu panel.</p>
              <div className="rounded-[16px] bg-surface px-4 py-3 text-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">Llevará a</p>
                <p className="mt-1 font-semibold">{businessName || dest}</p>
                <p className="truncate text-[13px] text-muted">{isPage ? 'Mini página: reseñas, redes y WiFi' : isWifi ? `Red WiFi: ${value.trim()}` : url}</p>
              </div>
            </>
          )}

          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-danger">{error}</p>}
        </div>

        <div className="flex justify-between gap-3 border-t border-line px-6 py-4">
          {step > firstStep!
            ? <Button variant="secondary" icon="arrow_back" onClick={() => { setError(null); setStep(prevStep()!) }}>Atrás</Button>
            : <Button variant="secondary" onClick={() => navigate('/app')}>Cancelar</Button>}
          {step < STEPS.length - 1
            ? <Button disabled={!(step === 0 ? cardId.length >= 4 : canNext)} loading={busy && step === 0} onClick={next}>{step === 0 ? 'Continuar' : 'Siguiente'}</Button>
            : <Button icon="check" disabled={!canNext} loading={busy} onClick={finish}>{editing ? 'Guardar cambios' : 'Programar ClipCard'}</Button>}
        </div>
      </div>

      <Modal open={!!done} onClose={() => navigate('/app')} width={420}>
        {done && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="relative grid size-20 place-items-center" aria-hidden>
              <span className="anim-burst absolute inset-0 rounded-full bg-[#30D158]/40" />
              <span className="anim-pop grid size-20 place-items-center rounded-full bg-[#30D158] shadow-[0_12px_30px_-8px_rgba(48,209,88,.7)]">
                <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="anim-draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
            </div>
            <h2 className="text-[28px] font-semibold">{editing ? '¡Destino actualizado!' : '¡ClipCard programada!'}</h2>
            <div className="w-full rounded-2xl bg-surface p-4 text-left">
              <p className="text-[13px] font-semibold text-[#248A3D]">Listo</p>
              <p className="mt-1 text-sm text-muted">El chip NFC de tu ClipCard <b className="text-ink">{done.name}</b> ahora lleva a:</p>
              <div className="mt-3 flex items-center gap-3 rounded-[16px] bg-white p-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${DESTS.find(d => d.key === done.destination)?.tone}`}><Icon name={DESTS.find(d => d.key === done.destination)?.icon ?? 'link'} /></span>
                <div className="min-w-0"><p className="truncate font-semibold">{done.business || done.destination}</p><p className="text-[13px] text-muted">{done.destination}</p></div>
              </div>
            </div>
            <div className="flex w-full gap-3">
              <Button full variant="secondary" onClick={() => window.location.assign('/app/programar')}>Programar otra</Button>
              <Button full onClick={() => navigate('/app')}>Ir a mi panel</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
