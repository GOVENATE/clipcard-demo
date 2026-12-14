import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandIcon, Icon, Input, Modal, useToast, type Brand } from '../ui'
import { PLANS } from '../../pages/app/plans'
import type { PageInput, PageLink, PageSection, WifiNetwork } from '../../api/types'
import { categoryFromGoogle } from './categories'
import { RouletteEditor } from './RouletteEditor'
import { WhatsAppChannelEditor } from './WhatsAppChannelEditor'
import { PhotoPicker } from './PhotoPicker'
import { CoverPicker } from './CoverPicker'
import { PromoSlotsEditor } from './PromoSlotsEditor'
import { ThemePicker } from './ThemePicker'
import { WELCOME_DEFAULT, emptyPage, linkUrl, linksFromGoogle, type BusinessHit, type SocialFound } from './pageModel'

const LINK_FIELDS: { key: PageLink; label: string; placeholder: string; brand: Brand }[] = [
  { key: 'instagram', label: 'Instagram', placeholder: '@minegocio', brand: 'instagram' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/minegocio', brand: 'facebook' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@minegocio', brand: 'tiktok' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: '33 1234 5678', brand: 'whatsapp' },
  { key: 'website', label: 'Sitio web', placeholder: 'minegocio.com', brand: 'website' },
]

function Section({ title, logo, on, onToggle, children, locked, onLocked, soon }: { title: string; logo: ReactNode; on: boolean; onToggle: (v: boolean) => void; children: ReactNode; locked?: string; onLocked?: () => void; soon?: boolean }) {
  if (soon) {
    return (
      <div className="rounded-2xl border border-line bg-white">
        <button type="button" onClick={onLocked} className="flex w-full cursor-pointer items-center gap-3 p-4 text-left">
          <span className="opacity-60">{logo}</span>
          <span className="flex-1"><b className="block text-[15px] text-muted">{title}</b><span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B4DE0]"><Icon name="schedule" size={14} />Próximamente</span></span>
          <Icon name="lock" size={22} className="shrink-0 text-muted" />
        </button>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-line bg-white">
      <button type="button" role="switch" aria-checked={on && !locked} onClick={() => (locked ? onLocked?.() : onToggle(!on))} className="flex w-full cursor-pointer items-center gap-3 p-4 text-left">
        <span className={locked ? 'opacity-60' : ''}>{logo}</span>
        <span className="flex-1"><b className={`block text-[15px] ${locked ? 'text-muted' : ''}`}>{title}</b>
          {locked ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B4DE0]"><Icon name="workspace_premium" size={14} />Disponible en el plan {locked}</span>
            : <span className="text-xs text-muted">{on ? 'Se muestra en tu página' : 'Oculto'}</span>}</span>
        {locked ? <Icon name="lock" size={22} className="shrink-0 text-muted" /> : (
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-success' : 'bg-line'}`}>
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        )}
      </button>
      {on && !locked && <div className="flex flex-col gap-3 border-t border-line p-4">{children}</div>}
    </div>
  )
}

/** Editor de la mini página: datos del negocio y secciones (reseñas, redes y contacto, menú, lealtad). Lo usan el cliente y el admin. */
export function PageEditor({ value, onChange, search, social, images, plan, upload, menuItems, menuLink }: { value: PageInput; onChange: (v: PageInput) => void; search: (q: string, zona?: string) => Promise<BusinessHit[]>; social?: (website: string) => Promise<SocialFound>; images?: (placeId?: string | null, website?: string | null) => Promise<{ coverUrl: string | null; logoUrl: string | null }>; networks?: WifiNetwork[]; plan?: string; upload?: (file: File) => Promise<string>; menuItems?: { id: number; name: string }[]; menuLink?: string }) {
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  // La lealtad es solo de ClipPlus. Sin `plan` (admin) no hay límites.
  const [upgrade, setUpgrade] = useState<string | null>(null)
  const lock = (feature: 'menu' | 'loyalty') => (plan && plan !== 'Plus' && feature === 'loyalty' ? 'ClipPlus' : undefined)
  const pickMenu = async (file?: File) => {
    if (!file || !upload) return
    setUploading(true)
    try { const url = await upload(file); onChange({ ...value, menu: { ...value.menu, url } }) } catch (e) { toast((e as Error).message) }
    setUploading(false)
  }
  const [q, setQ] = useState('')
  // Paso 1: buscar el negocio en Google antes del formulario (o saltarlo si no está en Google).
  const [skipped, setSkipped] = useState(false)
  const [editingPlace, setEditingPlace] = useState(false)
  const [hits, setHits] = useState<BusinessHit[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [raw, setRaw] = useState<Partial<Record<PageLink, string>>>({})
  // Redes elegidas: las que ya tienen dato más las que el usuario toca.
  const [picked, setShown] = useState<PageLink[]>([])
  const shown = [...new Set([...LINK_FIELDS.filter(f => value.links[f.key]).map(f => f.key), ...picked])]
  const set = (patch: Partial<PageInput>) => onChange({ ...value, ...patch })
  const [chanOpen, setChanOpen] = useState(false)
  const toggle = (s: PageSection, v: boolean) => set({ sections: { ...value.sections, [s]: v } })

  // Busca solo mientras escribe (medio segundo después de dejar de teclear); la última búsqueda gana.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastQ = useRef('')
  // Un solo campo: nombre y zona juntos ("Starbucks Juriquilla") y Google trae esa sucursal.
  const type = (text: string) => {
    setQ(text)
    clearTimeout(timer.current)
    const term = text.trim()
    const key = term
    lastQ.current = key
    if (term.length < 3) { setHits(null); setSearchError(null); setSearching(false); return }
    setSearching(true)
    timer.current = setTimeout(async () => {
      try { const r = await search(term); if (lastQ.current === key) { setHits(r); setSearchError(null) } }
      catch (err) { if (lastQ.current === key) { setSearchError((err as Error).message); setHits([]) } }
      if (lastQ.current === key) setSearching(false)
    }, 500)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // Lo último que hay en el formulario, para completar con lo que llega después (las redes tardan un poco).
  const latest = useRef(value)
  useEffect(() => { latest.current = value })
  const [finding, setFinding] = useState(false)
  const [findingImages, setFindingImages] = useState(false)
  const choose = (h: BusinessHit) => {
    // Lo que ya escribió el negocio no se toca: solo se llena lo vacío.
    const fill = (links: PageInput['links'], found: Partial<Record<PageLink, string | null>>) => {
      const next = { ...links }
      for (const k of Object.keys(found) as PageLink[]) if (!next[k] && found[k]) next[k] = found[k]!
      return next
    }
    const links = fill(value.links, linksFromGoogle(h))
    const any = Object.values(links).some(Boolean)
    set({ googleReviewUrl: h.url, placeId: h.placeId ?? value.placeId, name: value.name.trim() ? value.name : h.name, category: categoryFromGoogle(h.category) ?? value.category,
      links, sections: any ? { ...value.sections, links: true } : value.sections })
    clearTimeout(timer.current); lastQ.current = ''; setSearching(false); setHits(null); setQ('')
    setRaw({}); setEditingPlace(false)
    // Portada y logo del negocio (Google, Facebook o su sitio web): se ponen solos, solo si aún no hay.
    if (images && upload && (h.placeId || h.website) && (!value.coverUrl || !value.photoUrl)) {
      setFindingImages(true)
      images(h.placeId, h.website).then(found => {
        const v = latest.current
        const next = { ...v, ...(!v.coverUrl && found.coverUrl ? { coverUrl: found.coverUrl } : {}), ...(!v.photoUrl && found.logoUrl ? { photoUrl: found.logoUrl } : {}) }
        if (next.coverUrl !== v.coverUrl || next.photoUrl !== v.photoUrl) onChange(next)
      }).catch(() => { /* sin imágenes: las puede subir */ }).finally(() => setFindingImages(false))
    }
    if (social && h.website) {
      setFinding(true)
      social(h.website).then(found => {
        const v = latest.current
        const { websiteIsSocial, ...nets } = found
        // Si su "sitio web" en realidad abre su Instagram/Facebook/TikTok, no se repite como sitio web.
        const base = websiteIsSocial && v.links.website === h.website ? { ...v.links, website: null } : v.links
        const merged = fill(base, nets)
        if (Object.values(merged).some(Boolean)) onChange({ ...v, links: merged, sections: { ...v.sections, links: true } })
      }).catch(() => { /* sin redes extra */ }).finally(() => setFinding(false))
    }
  }

  const finder = (
    <>
      <Input label="Busca tu negocio" icon={<Icon name={searching ? 'progress_activity' : 'search'} size={20} className={searching ? 'animate-spin text-primary' : ''} />}
        placeholder="Starbucks Juriquilla, Querétaro" value={q} autoComplete="off" enterKeyHint="search" autoFocus
        onChange={e => type(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
      <p className="-mt-1 text-xs text-muted">Escribe el nombre y la zona o sucursal, y elige tu negocio de la lista.</p>
      {searchError && <p className="text-xs font-semibold text-danger">{searchError}</p>}
      {hits && !searching && (hits.length ? (
        <div className="flex flex-col gap-2">
          {hits.map(h => (
            <button key={h.url + h.name} type="button" onClick={() => choose(h)} className="cursor-pointer rounded-xl border border-line px-3 py-2.5 text-left hover:bg-surface">
              <p className="text-sm font-semibold">{h.name}</p>
              {h.address && <p className="flex items-start gap-1 text-xs text-ink"><Icon name="location_on" size={14} className="mt-px shrink-0 text-muted" />{h.address}</p>}
              <p className="truncate text-xs text-muted">{[h.category, h.rating ? `★ ${h.rating}` : null].filter(Boolean).join(' · ')}</p>
            </button>
          ))}
        </div>
      ) : <p className="text-xs text-muted">No encontramos resultados. Revisa el nombre o agrega la colonia o ciudad.</p>)}
    </>
  )

  if (!skipped && !value.googleReviewUrl && !value.name.trim()) return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-3"><BrandIcon brand="google" size={40} /><div><p className="font-semibold">Encuentra tu negocio</p><p className="text-xs text-muted">Traemos tu portada, logo, reseñas y redes de Google.</p></div></div>
      {finder}
      <button type="button" onClick={() => setSkipped(true)} className="cursor-pointer self-start text-[13px] font-semibold text-primary">Mi negocio no está en Google ›</button>
    </div>
  )

  const menuFileFields = (
    <>
      <Input label="Enlace del menú" icon="link" placeholder="https://..." value={value.menu.url ?? ''} onChange={e => set({ menu: { ...value.menu, url: e.target.value.trim() || null } })} />
        {upload && (
          <label className="press flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 text-[13px] font-semibold text-primary">
            <Icon name={uploading ? 'progress_activity' : 'upload_file'} size={20} className={uploading ? 'animate-spin' : ''} />{uploading ? 'Subiendo…' : 'Subir PDF o foto del menú'}
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={e => { void pickMenu(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        )}
    </>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
        {findingImages && <p className="flex items-center gap-2 rounded-xl bg-primary-soft px-3 py-2 text-[13px] font-semibold text-primary"><Icon name="progress_activity" size={16} className="animate-spin" />Buscando la portada y el logo de tu negocio…</p>}
        {upload && <CoverPicker value={value.coverUrl ?? null} auto={value.googleCoverUrl} onChange={coverUrl => set({ coverUrl })} upload={upload} />}
        {upload && <PhotoPicker value={value.photoUrl} auto={value.googleLogoUrl} onChange={photoUrl => set({ photoUrl })} upload={upload} />}
        <ThemePicker value={value.theme} onChange={theme => set({ theme })} background={value.backgroundUrl} onBackground={(backgroundUrl, theme) => set({ backgroundUrl, theme })} upload={upload} />
        <Input label="Nombre del negocio" placeholder="Café Luna" value={value.name} maxLength={160} onChange={e => set({ name: e.target.value })} />
      </div>

      <Section title="Reseñas con estrellas" logo={<BrandIcon brand="google" size={40} />} on={value.sections.reviews} onToggle={v => toggle('reviews', v)}>
        {value.googleReviewUrl && !editingPlace ? (
          <div className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2.5 text-[13px] text-green-700">
            <Icon name="check_circle" size={18} fill /><span className="flex-1 truncate">Reseñas de Google conectadas{value.name ? ` · ${value.name}` : ''}</span>
            <button type="button" onClick={() => setEditingPlace(true)} className="cursor-pointer font-semibold">Editar</button>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted">Con 4 o 5 estrellas invitamos a tus clientes a dejarte reseña en Google; con menos, les pedimos qué mejorar.</p>
            {finder}
            {editingPlace && <button type="button" onClick={() => { setEditingPlace(false); type('') }} className="cursor-pointer self-start text-[13px] font-semibold text-muted">Cancelar</button>}
          </>
        )}
        <Input label="Mensaje después de calificar" icon="waving_hand" placeholder={WELCOME_DEFAULT} value={value.welcomeMessage ?? WELCOME_DEFAULT} maxLength={160}
          onChange={e => set({ welcomeMessage: e.target.value })} onBlur={e => { if (!e.target.value.trim()) set({ welcomeMessage: WELCOME_DEFAULT }) }} />
      </Section>

      <Section title="Redes y contacto" logo={<span className="flex -space-x-2">{(['instagram', 'facebook', 'tiktok'] as Brand[]).map(b => <BrandIcon key={b} brand={b} size={32} className="rounded-full ring-2 ring-white" />)}</span>} on={value.sections.links} onToggle={v => toggle('links', v)}>
        <p className="text-xs text-muted">{finding ? 'Buscando las redes de tu negocio…' : 'Las que encontramos de tu negocio ya están puestas. Revisa, toca otras para agregarlas o escribe tu usuario o número.'}</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {LINK_FIELDS.map(f => {
            const on = shown.includes(f.key)
            return (
              <button key={f.key} type="button" aria-pressed={on} onClick={() => {
                if (on) { setShown(shown.filter(k => k !== f.key)); setRaw({ ...raw, [f.key]: '' }); set({ links: { ...value.links, [f.key]: null } }) }
                else setShown([...shown, f.key])
              }} className={`relative flex h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-1 text-[12px] font-semibold transition-colors ${on ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-white text-muted hover:bg-surface'}`}>
                <BrandIcon brand={f.brand} size={26} /><span className="w-full truncate text-center">{f.label}</span>
                <span className={`absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-primary text-white transition-opacity ${on ? 'opacity-100' : 'opacity-0'}`}><Icon name="check" size={12} /></span>
              </button>
            )
          })}
        </div>
        {LINK_FIELDS.filter(f => shown.includes(f.key)).map(f => {
          const typed = raw[f.key] ?? value.links[f.key] ?? ''
          const bad = !!typed.trim() && !linkUrl(f.key, typed)
          return (
            <Input key={f.key} label={f.label} icon={<BrandIcon brand={f.brand} size={22} className="-ml-0.5" />} placeholder={f.placeholder} value={typed}
              error={bad ? 'Revisa el dato: no parece válido.' : undefined}
              onChange={e => { const v = e.target.value; setRaw({ ...raw, [f.key]: v }); set({ links: { ...value.links, [f.key]: linkUrl(f.key, v) } }) }} />
          )
        })}
      </Section>

      {/* El WiFi va solo en las placas WiFi: ya no se edita desde la mini página. */}

      <Section title="Menú digital" logo={<BrandIcon brand="menu" size={40} />} locked={lock('menu')} onLocked={() => setUpgrade(lock('menu') ?? null)} on={value.sections.menu} onToggle={v => toggle('menu', v)}>
        {menuLink && (
          <Link to={menuLink} className="group press relative block overflow-hidden rounded-2xl bg-gradient-to-br from-[#1b1f3b] via-[#5b2a3a] to-[#ff6b4a] p-4 text-white shadow-[0_12px_30px_-14px_rgba(255,107,74,.7)] transition-transform hover:-translate-y-0.5">
            {/* Platillos de muestra flotando: invitan a tocar. */}
            <span aria-hidden className="pointer-events-none absolute right-3 top-3 flex rotate-6 gap-1.5 opacity-90">
              {['lunch_dining', 'local_cafe', 'icecream'].map((i, k) => (
                <span key={i} className="grid size-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur transition-transform duration-300 group-hover:-translate-y-1" style={{ transitionDelay: `${k * 60}ms` }}><Icon name={i} size={19} /></span>
              ))}
            </span>
            <p className="relative max-w-[55%] text-[12px] font-semibold uppercase tracking-wide text-white/70">{menuItems?.length ? `${menuItems.length} platillos` : 'Nuevo'}</p>
            <b className="relative mt-1 block max-w-[62%] text-[17px] leading-snug">{menuItems?.length ? 'Tu menú digital con fotos y precios' : 'Arma tu menú digital con fotos y precios'}</b>
            <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[#1b1f3b] shadow-lg">
              <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-[#ff6b4a] opacity-75" /><span className="relative inline-flex size-2 rounded-full bg-[#ff6b4a]" /></span>
              {menuItems?.length ? 'Da clic aquí para editarlo' : 'Da clic aquí y arma tu menú'}
              <Icon name="arrow_forward" size={18} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        )}
        {menuLink && (
          <button type="button" role="switch" aria-checked={value.menu.ai !== false} onClick={() => set({ menu: { ...value.menu, ai: !(value.menu.ai !== false) } })}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line p-3.5 text-left">
            <Icon name="auto_awesome" size={24} className="shrink-0 text-violet-600" />
            <span className="flex-1"><b className="block text-[14px]">Asistente IA en tu menú</b><span className="text-xs text-muted">Tus clientes le preguntan qué pedir y les contesta con tus platillos y precios.</span></span>
            <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${value.menu.ai !== false ? 'bg-success' : 'bg-line'}`}>
              <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${value.menu.ai !== false ? 'left-[22px]' : 'left-0.5'}`} />
            </span>
          </button>
        )}
        {menuLink ? (
          <details className="group/pdf rounded-xl border border-line">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 text-[13px] font-semibold text-muted [&::-webkit-details-marker]:hidden">
              <Icon name="description" size={18} /><span className="flex-1">¿Ya tienes tu menú en PDF, foto o enlace?</span><Icon name="expand_more" size={20} className="transition-transform group-open/pdf:rotate-180" />
            </summary>
            <div className="flex flex-col gap-3 px-3.5 pb-3.5">
              <p className="text-xs text-muted">Súbelo o pega el enlace. Si tienes menú digital, tus clientes ven ese.</p>
              {menuFileFields}
            </div>
          </details>
        ) : (
          <>
            <p className="text-xs text-muted">Sube el menú (PDF o foto) o pega el enlace donde ya lo tienes.</p>
            {menuFileFields}
          </>
        )}
      </Section>

      <Section title="Promociones" logo={<BrandIcon brand="promos" size={40} />} locked={lock('menu')} onLocked={() => setUpgrade(lock('menu') ?? null)} on={value.sections.promos} onToggle={v => toggle('promos', v)}>
        <PromoSlotsEditor value={value.promos} onChange={promos => set({ promos })} upload={upload} menuItems={menuItems} />
      </Section>

      <Section title="Ruleta de premios" logo={<BrandIcon brand="roulette" size={40} />} on={!!value.sections.roulette} onToggle={v => set({ sections: { ...value.sections, roulette: v }, roulette: value.roulette ?? emptyPage().roulette })}>
        <RouletteEditor value={value.roulette ?? emptyPage().roulette!} onChange={roulette => set({ roulette })} />
      </Section>

      {/* Lealtad: se ve pero aún no se puede activar. */}
      <Section title="Recompensas: canal de WhatsApp" logo={<BrandIcon brand="whatsapp" size={40} />} on={!!value.channel?.url || chanOpen} onToggle={v => { setChanOpen(v); if (!v) set({ channel: { ...(value.channel ?? emptyPage().channel!), url: null } }) }}>
        <WhatsAppChannelEditor value={value.channel ?? emptyPage().channel!} onChange={channel => set({ channel })} />
      </Section>
      {upgrade && <UpgradeModal planName={upgrade} onClose={() => setUpgrade(null)} />}
    </div>
  )
}

/** Recuadro "Adquiere ClipPlus": lo que incluye el plan, su precio y el botón para contratarlo. */
function UpgradeModal({ planName, onClose }: { planName: string; onClose: () => void }) {
  const plan = PLANS.find(p => p.name === planName)
  if (!plan) return null
  const premium = plan.id === 'plus'
  return (
    <Modal open onClose={onClose} width={440}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span className={`anim-pop grid size-16 place-items-center rounded-2xl text-white shadow-lg ${premium ? 'bg-gradient-to-br from-[#BF5AF2] to-[#7c3aed] shadow-[#7c3aed]/30' : 'bg-primary shadow-primary/30'}`}>
          <Icon name="workspace_premium" size={34} fill />
        </span>
        <div>
          <h2 className="text-[22px] font-bold">Adquiere la versión {plan.name}</h2>
          <p className="mt-1 text-[14px] text-muted">{premium ? 'El programa de lealtad es parte del plan ClipPlus.' : 'Esta opción es parte del plan ClipMáster.'} {plan.tagline}.</p>
        </div>
        <ul className="flex w-full flex-col gap-2 rounded-2xl bg-surface p-4 text-left text-[14px]">
          {plan.features.map(f => (
            <li key={f} className="flex items-start gap-2"><Icon name="check_circle" size={18} fill className={`mt-0.5 shrink-0 ${premium ? 'text-[#9B4DE0]' : 'text-primary'}`} />{f}</li>
          ))}
        </ul>
        <p className="text-[15px]"><b className="text-[26px]">${plan.monthly}</b> <span className="text-muted">MXN al mes · IVA incluido</span></p>
        <Link to={`/app/comprar?plan=${encodeURIComponent(plan.plan)}`} className={`ui-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-white ${premium ? 'bg-gradient-to-r from-[#BF5AF2] to-[#7c3aed]' : 'bg-primary'}`}>
          <Icon name="rocket_launch" size={20} />Adquirir {plan.name}
        </Link>
        <button type="button" onClick={onClose} className="cursor-pointer text-[14px] font-semibold text-muted">Ahora no</button>
      </div>
    </Modal>
  )
}
