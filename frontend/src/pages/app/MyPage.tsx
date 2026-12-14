import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, ErrorState, Icon, Loading, SavedOverlay } from '../../components/ui'
import { AddCardFirst } from './AddCardFirst'
import { PageEditor } from '../../components/page/PageEditor'
import { emptyPage, pageError, toInput, type BusinessHit } from '../../components/page/pageModel'
import { createMyPage, myMenu, findImages, findSocial, myCards, myPages, myWifi, searchPlaces, summary, updateMyPage, type MyCard } from '../../api/app'
import { uploadMenu } from '../../api/admin'
import { RouletteWinners } from '../../components/page/RouletteWinners'
import type { BusinessPage, PageInput, WifiNetwork } from '../../api/types'

const searchGoogle = async (q: string, zona = ''): Promise<BusinessHit[]> =>
  (await searchPlaces(q, zona)).map(p => ({ name: p.name, address: p.address, category: p.category || undefined, url: p.reviewUrl, placeId: p.placeId, rating: p.rating, website: p.website, phone: p.phone }))

// "Mi página": lo que ven tus clientes al tocar o escanear tus ClipCards.
export default function MyPage() {
  const [pages, setPages] = useState<BusinessPage[] | null>(null)
  const [cards, setCards] = useState<MyCard[]>([])
  const [networks, setNetworks] = useState<WifiNetwork[]>([])
  const [current, setCurrent] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<PageInput>(emptyPage())
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [planName, setPlanName] = useState('Máster')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()
  const [menuItems, setMenuItems] = useState<{ id: number; name: string }[]>([])
  useEffect(() => { if (typeof current === 'number') myMenu(current).then(m => setMenuItems(m.categories.flatMap(c => c.items).filter(i => i.id).map(i => ({ id: i.id!, name: i.name })))).catch(() => setMenuItems([])) }, [current])
  // Cambios sin guardar: se compara con lo último guardado (o con la página vacía si aún no existe).
  const dirty = savedAt !== null && JSON.stringify(form) !== savedAt
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const load = async () => {
    try {
      const [p, c, s] = await Promise.all([myPages(), myCards(), summary()])
      setPages(p); setCards(c.filter(x => x.product !== 'Placa')); setPlanName(s.plan) // las placas WiFi no muestran la mini web
      if (p.length) { setCurrent(cur => (typeof cur === 'number' && p.some(x => x.id === cur) ? cur : p[0].id)); }
      else { setCurrent('new'); setForm(f => (f.name ? f : emptyPage(s.name))) }
    } catch { setLoadError(true) }
  }
  useEffect(() => { void load(); myWifi().then(setNetworks).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const p = pages?.find(x => x.id === current)
    if (p) { const f = toInput(p); setForm(f); setSavedAt(JSON.stringify(f)) }
    else if (current === 'new') setSavedAt(s => s ?? JSON.stringify(emptyPage()))
  }, [current, pages])

  if (loadError) return <ErrorState onRetry={() => { setLoadError(false); void load() }} />
  if (!pages) return <Loading />
  // Sin tarjetas ni página: primero agrega su ClipCard (su vendedor ya le dejó la mini web lista). Así no crea otra por error.
  if (!pages.length && !cards.length) return <AddCardFirst text="Tu mini web viene lista con tu ClipCard. Agrégala con el ID y la clave que te mandamos y aquí podrás editarla." />

  const page = typeof current === 'number' ? pages.find(p => p.id === current) : undefined
  const save = async () => {
    const err = pageError(form) ?? null
    if (err) { setError(err); return }
    setError(null); setBusy(true)
    try {
      const saved = page ? await updateMyPage(page.id, form) : await createMyPage(form)
      setSavedAt(JSON.stringify(form))
      setCurrent(saved.id)
      setDone(true) // animación de "¡Listo!" y de vuelta al panel
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  const firstLinked = cards.find(c => page && c.pageId === page.id)

  return (
    <div className="flex flex-col gap-5 pb-24">
      {done && <SavedOverlay title="¡Listo!" text="Tu página quedó guardada." onDone={() => navigate('/app')} />}
      <div>
        <h1 className="text-[28px] font-semibold leading-tight">Mi página</h1>
        <p className="text-sm text-muted">Lo que ven tus clientes al tocar o escanear tu ClipCard. Activa solo lo que quieras mostrar.</p>
      </div>

      {/* Solo los negocios que ya tiene; sin opción de agregar otro desde aquí. */}
      {pages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {pages.map(p => (
            <button key={p.id} onClick={() => setCurrent(p.id)} className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${current === p.id ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-white text-muted'}`}>{p.name}</button>
          ))}
        </div>
      )}

      <PageEditor value={form} onChange={setForm} search={searchGoogle} social={findSocial} images={findImages} networks={networks} plan={planName} upload={f => uploadMenu(f, 'app')} menuItems={menuItems} menuLink="/app/menu" />

      {page && (
        <>
          {page.sections.roulette && <RouletteWinners pageId={page.id} />}
          {firstLinked && <a href={`/r/${firstLinked.publicId}?src=prueba`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 self-start text-[13px] font-semibold text-primary"><Icon name="visibility" size={16} />Ver mi página como cliente</a>}
        </>
      )}

      {/* En teléfono va justo encima de la barra de pestañas (que está fija abajo); en computadora, hasta abajo. */}
      <div className="fixed inset-x-0 bottom-[calc(66px+max(env(safe-area-inset-bottom),12px))] z-30 border-t border-black/5 bg-white/90 shadow-[0_-8px_24px_-16px_rgba(0,0,0,.25)] backdrop-blur-xl lg:bottom-0">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          {error ? <p className="flex-1 text-[13px] font-semibold text-danger">{error}</p>
            : <p className={`flex-1 text-[13px] ${dirty ? 'font-semibold text-amber-700' : 'text-muted'}`}>{dirty ? 'Tienes cambios sin guardar' : page ? `Todo guardado · ${page.updated ?? '—'}` : 'Aún no se guarda'}</p>}
          <Button icon="check" loading={busy} disabled={!!page && !dirty} onClick={save}>{page ? 'Guardar cambios' : 'Crear página'}</Button>
        </div>
      </div>
    </div>
  )
}
