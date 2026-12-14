import { useEffect, useState } from 'react'
import { ErrorState, Loading, Segmented } from '../../components/ui'
import { MenuManager } from '../../components/menu/MenuManager'
import { importMyMenu, myCards, myMenu, myPages, saveMyMenu, updateMyPage, type MyCard } from '../../api/app'
import { uploadMenu } from '../../api/admin'
import type { BusinessPage } from '../../api/types'
import { AddCardFirst } from './AddCardFirst'
import { toInput } from '../../components/page/pageModel'

// "Menú": el negocio arma su menú digital por categorías; sus clientes lo ven desde la mini página.
export default function MenuPage() {
  const [pages, setPages] = useState<BusinessPage[] | null>(null)
  const [cards, setCards] = useState<MyCard[]>([])
  const [current, setCurrent] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const load = () => Promise.all([myPages(), myCards()]).then(([p, c]) => { setPages(p); setCards(c); setCurrent(cur => cur ?? p[0]?.id ?? null) }).catch(() => setError(true))
  useEffect(() => { void load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState onRetry={() => { setError(false); void load() }} />
  if (!pages) return <Loading />
  const page = pages.find(p => p.id === current)
  if (!page) return <AddCardFirst text="Primero agrega tu ClipCard para tener tu mini página; ahí se mostrará tu menú." />
  const card = cards.find(c => c.pageId === page.id && c.product !== 'Placa') ?? cards.find(c => c.pageId === page.id)
  const turnOn = async () => {
    const saved = await updateMyPage(page.id, { ...toInput(page), sections: { ...page.sections, menu: true } })
    setPages(ps => ps!.map(p => (p.id === saved.id ? saved : p)))
  }

  // Promociones: se guardan en la página, así que son las mismas de la mini página.
  const savePage = async (patch: Partial<ReturnType<typeof toInput>>) => {
    const saved = await updateMyPage(page.id, { ...toInput(page), ...patch })
    setPages(ps => ps!.map(p => (p.id === saved.id ? saved : p)))
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[34px] font-bold leading-tight tracking-[-0.02em]">Menú</h1>
        <p className="text-[15px] text-muted">Lo que ven tus clientes al abrir tu menú.</p>
      </div>
      {pages.length > 1 && pages.length <= 3 && (
        <Segmented value={String(current)} onChange={v => setCurrent(Number(v))} options={pages.map(p => ({ value: String(p.id), label: p.name }))} />
      )}
      {pages.length > 3 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {pages.map(p => <button key={p.id} onClick={() => setCurrent(p.id)} className={`press h-9 shrink-0 cursor-pointer rounded-full px-4 text-[14px] font-semibold ${current === p.id ? 'bg-ink text-white' : 'bg-surface text-muted'}`}>{p.name}</button>)}
        </div>
      )}
      <MenuManager key={page.id} menuOn={page.sections.menu} onTurnOn={() => void turnOn()}
        previewUrl={card ? `/r/${card.publicId}/menu?src=prueba` : null}
        promos={{ value: page.promos ?? [], on: page.sections.promos, upload: f => uploadMenu(f, 'app'),
          save: promos => savePage({ promos }), toggle: on => savePage({ sections: { ...page.sections, promos: on } }) }}
        api={{ load: () => myMenu(page.id), save: m => saveMyMenu(page.id, m), importMenu: m => importMyMenu(page.id, m), upload: f => uploadMenu(f, 'app') }} />
    </div>
  )
}
