import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Icon, Logo, Sheet } from '../../components/ui'
import { publicMenu, track } from '../../api/admin'
import { fileUrl } from '../../api/client'
import type { MenuItem, PublicMenu } from '../../api/types'
import { useMenuTheme } from '../../components/menu/useMenuTheme'
import { iconOf, money, tagInfo } from '../../components/menu/menuModel'
import { MenuAssistant } from '../../components/menu/MenuAssistant'

// Menú digital público, con el patrón de las apps de delivery: portada, pestañas subrayadas y lista con foto a la derecha.
export default function MenuView() {
  const { publicId = '' } = useParams()
  const [menu, setMenu] = useState<PublicMenu | null>(null)
  const [failed, setFailed] = useState(false)
  const [q, setQ] = useState('')
  const [searching, setSearching] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [open, setOpen] = useState<MenuItem | null>(null)
  const [compact, setCompact] = useState(false)
  const sections = useRef<Record<number, HTMLElement | null>>({})
  const tabs = useRef<HTMLDivElement>(null)
  const test = new URLSearchParams(window.location.search).get('src') === 'prueba'
  const { dark, toggle } = useMenuTheme()

  useEffect(() => { publicMenu(publicId).then(m => { setMenu(m); setActive(m.categories[0]?.id ?? null); document.title = `Menú · ${m.name}` }).catch(() => setFailed(true)) }, [publicId])

  // Pestaña activa = la última categoría cuyo título ya pasó debajo de la barra fija (o la última al llegar al final).
  useEffect(() => {
    if (!menu) return
    const onScroll = () => {
      setCompact(window.scrollY > 180)
      if (q) return
      const els = Object.values(sections.current).filter(Boolean) as HTMLElement[]
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      const cur = atEnd ? els[els.length - 1] : els.filter(el => el.getBoundingClientRect().top < window.innerHeight * 0.45).pop()
      if (cur) setActive(Number(cur.dataset.id))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [menu, q])
  useEffect(() => { tabs.current?.querySelector(`[data-tab="${active}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }, [active])

  const all = useMemo(() => menu?.categories.flatMap(c => c.items) ?? [], [menu])
  const promoOf = (id?: number) => menu?.promos.find(p => p.itemId && p.itemId === id)
  const filtered = useMemo(() => {
    if (!menu) return []
    const s = q.trim().toLowerCase()
    return menu.categories.map(c => ({ ...c, items: s ? c.items.filter(i => `${i.name} ${i.description ?? ''}`.toLowerCase().includes(s)) : c.items })).filter(c => c.items.length)
  }, [menu, q])

  if (failed) return (
    <div className="grid min-h-dvh place-items-center bg-[var(--m-bg)] p-6 text-center text-[var(--m-text)]">
      <div className="flex flex-col items-center gap-3"><Icon name="restaurant_menu" size={36} className="text-[var(--m-muted)]" /><p className="font-semibold">Este menú no está disponible.</p><Logo dark={dark} /></div>
    </div>
  )
  if (!menu) return <div className="grid min-h-dvh place-items-center bg-[var(--m-bg)]"><Icon name="progress_activity" className="animate-spin text-[var(--m-muted)]" /></div>

  const featured = all.filter(i => i.featured && i.available).sort((a, b) => Number(!!b.image) - Number(!!a.image))
  const cover = fileUrl(menu.cover)
  const show = (i: MenuItem) => { setOpen(i); track(publicId, 'menu_item', test) }
  const go = (id: number) => { setActive(id); const el = sections.current[id]; if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 104, behavior: 'smooth' }) }

  return (
    <div className="menu-themed min-h-dvh bg-[var(--m-bg)] text-[var(--m-text)] antialiased">
      {/* Portada a lo ancho y logo encima. */}
      <header className="relative">
        {cover ? <div className="h-44 w-full overflow-hidden bg-[var(--m-soft)] sm:h-56"><img src={cover} alt="" className="size-full object-cover" /></div> : <div className="h-6" />}
        <div className="mx-auto max-w-2xl px-4">
          {menu.photo && <img src={fileUrl(menu.photo)} alt="" className={`relative ${cover ? "-mt-10" : ""} size-20 rounded-full border-4 border-[var(--m-bg)] bg-white object-contain`} />}
          <h1 className={`${menu.photo ? 'mt-2' : 'mt-4'} text-[28px] font-bold leading-tight tracking-[-0.02em]`}>{menu.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[14px] text-[var(--m-muted)]">
            {menu.category && <span>{menu.category}</span>}
            {menu.rating && <><span aria-hidden>·</span><span className="flex items-center gap-0.5 font-semibold text-[var(--m-text)]"><Icon name="star" size={16} fill />{menu.rating.toFixed(1)}</span>{menu.reviewCount ? <span>({menu.reviewCount.toLocaleString('es-MX')})</span> : null}</>}
            {menu.reviewUrl && <><span aria-hidden>·</span><a href={menu.reviewUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Ver reseñas</a></>}
          </p>
        </div>
      </header>

      {/* Barra fija: nombre (al bajar), buscador y pestañas subrayadas. */}
      <div className="sticky top-0 z-20 mt-4 border-b border-[var(--m-line)] bg-[var(--m-bg)]">
        <div className="mx-auto max-w-2xl px-4">
          <div className="flex h-12 items-center gap-2">
            {searching ? (
              <label className="flex h-10 flex-1 items-center gap-2 rounded-full bg-[var(--m-soft)] px-3.5">
                <Icon name="search" size={20} className="text-[var(--m-muted)]" />
                <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={`Buscar en ${menu.name}`} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--m-muted)]" />
                <button onClick={() => { setQ(''); setSearching(false) }} className="text-[13px] font-semibold">Cancelar</button>
              </label>
            ) : (
              <>
                <b className={`min-w-0 flex-1 truncate text-[16px] transition-opacity ${compact ? 'opacity-100' : 'opacity-0'}`}>{menu.name}</b>
                <button onClick={toggle} aria-label={dark ? 'Modo claro' : 'Modo oscuro'} title={dark ? 'Modo claro' : 'Modo oscuro'} className="press grid size-10 cursor-pointer place-items-center rounded-full bg-[var(--m-soft)]">
                  <Icon key={dark ? 'sun' : 'moon'} name={dark ? 'light_mode' : 'dark_mode'} size={22} className="anim-fade" />
                </button>
                <button onClick={() => setSearching(true)} aria-label="Buscar" className="grid size-10 place-items-center rounded-full bg-[var(--m-soft)]"><Icon name="search" size={22} /></button>
              </>
            )}
          </div>
          {!q && (
            <div ref={tabs} className="-mx-4 flex gap-5 overflow-x-auto px-4 [scrollbar-width:none]">
              {menu.categories.map(c => (
                <button key={c.id} data-tab={c.id} onClick={() => go(c.id!)}
                  className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[14px] font-semibold transition-colors ${active === c.id ? 'border-[var(--m-text)] text-[var(--m-text)]' : 'border-transparent text-[var(--m-muted)]'}`}>
                  <Icon name={iconOf(c.emoji)} size={18} />{c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <main className={`mx-auto max-w-2xl px-4 ${menu.ai ? 'pb-24' : 'pb-16'}`}>
        {!q && menu.promos.length > 0 && (
          <section className="pt-6">
            <h2 className="text-[20px] font-bold tracking-[-0.01em]">Promociones</h2>
            <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
              {menu.promos.map((p, n) => {
                const item = p.itemId ? all.find(i => i.id === p.itemId) : undefined
                return (
                  <button key={n} onClick={() => item && show(item)} className="relative flex h-32 w-72 shrink-0 snap-start flex-col justify-end overflow-hidden rounded-2xl bg-[var(--m-soft)] p-4 text-left">
                    {p.image && <><img src={fileUrl(p.image)} alt="" className="absolute inset-0 size-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" /></>}
                    <span className={`relative flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider ${p.image ? 'text-white/85' : 'text-[#e11900]'}`}><Icon name="sell" size={14} />Promo</span>
                    <b className={`relative text-[17px] leading-tight ${p.image ? 'text-white' : ''}`}>{p.title}</b>
                    {p.text && <span className={`relative line-clamp-1 text-[13px] ${p.image ? 'text-white/80' : 'text-[var(--m-muted)]'}`}>{p.text}</span>}
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {!q && featured.length > 0 && (
          <section className="pt-7">
            <h2 className="text-[20px] font-bold tracking-[-0.01em]">Destacados</h2>
            <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
              {featured.map(i => (
                <button key={i.id} onClick={() => show(i)} className="w-40 shrink-0 snap-start text-left">
                  <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[var(--m-soft)]">
                    {i.image ? <img src={fileUrl(i.image)} alt="" loading="lazy" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-[var(--m-muted)]"><Icon name="restaurant" size={28} /></span>}
                  </div>
                  <b className="mt-2 line-clamp-1 block text-[14px]">{i.name}</b>
                  <span className="text-[14px] text-[var(--m-muted)]">{money(i.price)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {filtered.map(c => (
          <section key={c.id} data-id={c.id} ref={el => { sections.current[c.id!] = el }} className="pt-8">
            <h2 className="text-[20px] font-bold tracking-[-0.01em]">{c.name}</h2>
            <ul className="mt-1 divide-y divide-[var(--m-line)]">
              {c.items.map(i => {
                const promo = promoOf(i.id)
                return (
                  <li key={i.id}>
                    <button onClick={() => show(i)} disabled={!i.available} className={`flex w-full gap-4 py-4 text-left ${i.available ? 'cursor-pointer' : 'opacity-45'}`}>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <b className="text-[16px] font-semibold leading-snug">{i.name}</b>
                        {i.description && <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-[var(--m-muted)]">{i.description}</p>}
                        <span className="mt-1.5 text-[15px] font-semibold">{money(i.price)}{i.priceNote && <span className="font-normal text-[var(--m-muted)]"> · {i.priceNote}</span>}</span>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--m-muted)]">
                          {promo && <span className="flex items-center gap-1 font-semibold text-[#e11900]"><Icon name="sell" size={14} />Promo</span>}
                          {!i.available && <span className="font-semibold text-[var(--m-text)]">Agotado</span>}
                          {i.tags.map(t => <span key={t} className="flex items-center gap-1"><Icon name={tagInfo(t).icon} size={14} />{tagInfo(t).label}</span>)}
                        </div>
                      </div>
                      {i.image && <img src={fileUrl(i.image)} alt="" loading="lazy" className="size-24 shrink-0 rounded-xl object-cover" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {q && !filtered.length && <p className="py-16 text-center text-[var(--m-muted)]">Sin resultados para “{q}”.</p>}
        {menu.fileUrl && <a href={fileUrl(menu.fileUrl)} target="_blank" rel="noreferrer" className="mt-8 flex items-center justify-center gap-1.5 rounded-full bg-[var(--m-soft)] py-3 text-[14px] font-semibold"><Icon name="description" size={18} />Ver menú en PDF</a>}
        <a href="https://example.com/?src=menu" target="_blank" rel="noopener" className={`mx-auto mt-12 flex w-fit ${dark ? 'opacity-70' : ''}`}><Logo dark={dark} /></a>
      </main>

      {menu.ai && <MenuAssistant publicId={publicId} business={menu.name} photo={menu.photo} items={all} onPick={show} test={test} />}

      <Sheet open={!!open} onClose={() => setOpen(null)} panelClassName="bg-[var(--m-bg)] text-[var(--m-text)]">
        {open && (
          <div className="flex flex-col gap-3 pb-2">
            {open.image && <img src={fileUrl(open.image)} alt={open.name} className="aspect-[4/3] w-full rounded-2xl object-cover" />}
            <h3 className="text-[24px] font-bold leading-tight tracking-[-0.02em]">{open.name}</h3>
            <p className="text-[17px]">{money(open.price)}{open.priceNote && <span className="text-[var(--m-muted)]"> · {open.priceNote}</span>}</p>
            {open.description && <p className="text-[15px] leading-relaxed text-[var(--m-muted)]">{open.description}</p>}
            {open.tags.length > 0 && <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--m-muted)]">{open.tags.map(t => <span key={t} className="flex items-center gap-1"><Icon name={tagInfo(t).icon} size={16} />{tagInfo(t).label}</span>)}</div>}
            {promoOf(open.id) && <p className="flex items-center gap-2 rounded-xl bg-[var(--m-soft)] px-4 py-3 text-[14px] font-semibold"><Icon name="sell" size={18} className="text-[#e11900]" />{promoOf(open.id)!.title}</p>}
          </div>
        )}
      </Sheet>
    </div>
  )
}
