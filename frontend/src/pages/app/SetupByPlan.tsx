import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandIcon, Button, Icon, Input, SavedOverlay } from '../../components/ui'
import { PageEditor } from '../../components/page/PageEditor'
import type { WifiValue } from '../../components/page/WifiPicker'
import { emptyWifi } from '../../components/page/wifiValue'
import { emptyPage, pageError, type BusinessHit } from '../../components/page/pageModel'
import { createMyPage, findImages, findSocial, myPages, myWifi, searchPlaces, setupCard, updateMyCard, updateMyPage, type MyCard } from '../../api/app'
import { uploadMenu } from '../../api/admin'
import type { PageInput, WifiNetwork } from '../../api/types'

const searchGoogle = async (q: string, zona = ''): Promise<BusinessHit[]> =>
  (await searchPlaces(q, zona)).map(p => ({ name: p.name, address: p.address, category: p.category || undefined, url: p.reviewUrl, placeId: p.placeId, rating: p.rating, website: p.website, phone: p.phone }))

/**
 * Configurar una tarjeta que ya trae su plan, en una sola pantalla y sin elegir destino:
 * WiFi directo → eliges la red y guardas. Mini web → eliges qué mostrar en tu página y guardas.
 * Al guardar: animación de "¡Listo!" y de vuelta al panel.
 */
export function SetupByPlan({ card }: { card: MyCard }) {
  const navigate = useNavigate()
  const wifiCard = card.destination === 'WiFi'
  const editing = !!card.pageId || !!card.wifiSsid
  const [name, setName] = useState(card.name ?? '')
  const [wifi, setWifi] = useState<WifiValue>(card.wifiSsid ? { networkId: card.wifiNetworkId, ssid: card.wifiSsid, password: card.wifiPassword ?? '' } : emptyWifi)
  const [nets, setNets] = useState<WifiNetwork[]>([])
  const [page, setPage] = useState<PageInput>(emptyPage(card.business ?? ''))
  const [pageId, setPageId] = useState<number | null>(card.pageId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    // Tarjeta nueva = formulario vacío. Las redes guardadas solo se ofrecen para elegir con un toque.
    if (wifiCard) { myWifi().then(setNets).catch(() => {}); return }
    myWifi().then(setNets).catch(() => {})
    // La mini web: solo se carga si esta tarjeta ya tiene la suya; una tarjeta nueva empieza en blanco.
    if (!card.pageId) return
    myPages().then(list => {
      const p = list.find(x => x.id === card.pageId)
      if (p) { setPageId(p.id); setPage({ name: p.name, category: p.category, placeId: p.placeId, googleReviewUrl: p.googleReviewUrl, photoUrl: p.photoUrl, coverUrl: p.coverUrl ?? null, googleCoverUrl: p.googleCoverUrl ?? null, googleLogoUrl: p.googleLogoUrl ?? null, backgroundUrl: p.backgroundUrl, theme: p.theme, sections: p.sections, links: p.links, wifi: p.wifi, menu: p.menu, promos: p.promos, loyalty: p.loyalty, roulette: p.roulette, channel: p.channel }) }
    }).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setError(null)
    const cardName = name.trim() || (wifiCard ? 'WiFi' : page.name.trim()) || card.publicId
    if (wifiCard && !wifi.ssid.trim()) { setError('Escribe el nombre de tu red WiFi.'); return }
    const pe = wifiCard ? null : pageError(page)
    if (pe) { setError(pe); return }
    setBusy(true)
    try {
      if (wifiCard) {
        const w = { wifiSsid: wifi.ssid.trim(), wifiPassword: wifi.password || undefined }
        const input = { name: cardName, destination: 'WiFi' as const, ...w }
        if (editing) await updateMyCard(card.publicId, input); else await setupCard(card.publicId, input)
      } else {
        const p = pageId ? await updateMyPage(pageId, page) : await createMyPage(page)
        setPageId(p.id)
        const input = { name: cardName, destination: 'Mini página' as const, pageId: p.id }
        if (editing) await updateMyCard(card.publicId, input); else await setupCard(card.publicId, input)
      }
      setSaved(true)
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-5 pb-28">
      {saved && <SavedOverlay title="¡Listo!" text={wifiCard ? 'Tu ClipCard ya conecta a tu WiFi.' : 'Tu página quedó guardada.'} onDone={() => navigate('/app')} />}
      <div className="flex items-center gap-3">
        {wifiCard ? <BrandIcon brand="wifi" size={44} /> : <span className="grid size-11 place-items-center rounded-full bg-violet-100 text-violet-600"><Icon name="web" size={26} /></span>}
        <div>
          <h1 className="text-[26px] font-semibold leading-tight">{wifiCard ? (editing ? 'Cambiar red WiFi' : 'Tu red WiFi') : 'Arma tu mini web'}</h1>
          <p className="text-sm text-muted">{wifiCard ? 'Tus clientes escanean la placa y se conectan a esta red.' : 'Activa lo que quieres que vean tus clientes y llena sus datos.'}</p>
        </div>
      </div>

      {wifiCard
        ? <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
            <Input label="Nombre de tu red WiFi" placeholder="Ej. Totalplay-1234" value={wifi.ssid} maxLength={64} autoCapitalize="none" autoCorrect="off"
              onChange={e => { setWifi({ networkId: null, ssid: e.target.value, password: wifi.password }); setError(null) }} />
            <Input label="Contraseña del WiFi (vacía si no tiene)" value={wifi.password} maxLength={63} autoCapitalize="none" autoCorrect="off"
              onChange={e => { setWifi({ networkId: null, ssid: wifi.ssid, password: e.target.value }); setError(null) }} />
            <p className="text-[12px] text-muted">Si cambias de internet o de contraseña, solo escribe la nueva aquí y guarda. Tu placa sigue igual, no hay que cambiarla.</p>
          </section>
        : <PageEditor value={page} onChange={v => { setPage(v); setError(null) }} search={searchGoogle} social={findSocial} images={findImages} networks={nets} plan={card.plan ?? undefined} upload={f => uploadMenu(f, 'app')} />}

      <section className="rounded-2xl border border-line bg-white p-4">
        <Input label="Nombre de esta tarjeta (opcional)" placeholder={wifiCard ? 'Ej. Recepción' : 'Ej. Mesa 1, Mostrador'} value={name} maxLength={120} onChange={e => setName(e.target.value)} />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <p className={`flex-1 text-[13px] ${error ? 'font-semibold text-danger' : 'text-muted'}`}>{error ?? 'Revisa y guarda para terminar.'}</p>
          <Button icon="check" loading={busy} onClick={save}>Guardar</Button>
        </div>
      </div>
    </div>
  )
}
