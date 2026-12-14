import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { ConnectWifi } from '../../components/page/ConnectWifi'
import { BrandIcon, Icon, type Brand } from '../../components/ui'
import { businessPhoto, sendFeedback, track } from '../../api/admin'
import { fileUrl } from '../../api/client'
import { themeOf, type MiniTheme } from '../../components/page/themes'
import { WELCOME_DEFAULT } from '../../components/page/pageModel'
import { RouletteWheel } from '../../components/page/RouletteWheel'
import { LoyaltyJoin } from '../../components/page/LoyaltyJoin'
import { StampGrid } from '../../components/loyalty/StampGrid'
import type { PageLink, Promo, PublicPage } from '../../api/types'

/** Cada clic dentro de la mini web se registra (las pruebas desde el panel, ?src=prueba, no cuentan). */
type Track = (target: string) => void

const LINKS: Record<PageLink, { label: string; brand: Brand }> = {
  instagram: { label: 'Instagram', brand: 'instagram' },
  facebook: { label: 'Facebook', brand: 'facebook' },
  tiktok: { label: 'TikTok', brand: 'tiktok' },
  whatsapp: { label: 'WhatsApp', brand: 'whatsapp' },
  website: { label: 'Sitio web', brand: 'website' },
}
/** Tipografía del sistema (San Francisco en iPhone, Roboto en Android) para que la mini web se sienta nativa. */
const IOS_FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,Roboto,sans-serif'
type View = (src: string, alt: string) => void
const RATING_TEXT = ['', 'Malo', 'Regular', 'Bien', 'Muy bien', '¡Excelente!']

/** Texto corto bajo cada red: @usuario, número o dominio. */
function linkHint(k: PageLink, url: string): string {
  try {
    const u = new URL(url)
    if (k === 'whatsapp') return u.pathname.replace(/\D/g, '').replace(/^52(\d{10})$/, '$1').replace(/(\d{2})(\d{4})(\d{4})/, '$1 $2 $3') || 'Escríbenos'
    if (k === 'website') return u.hostname.replace(/^www\./, '')
    const handle = u.pathname.split('/').filter(Boolean)[0]
    return handle ? (handle.startsWith('@') ? handle : `@${handle}`) : u.hostname
  } catch { return LINKS[k].label }
}

/** Iniciales del negocio (hasta 2 letras, ignorando lo que va entre paréntesis). */
const initials = (name: string) =>
  name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || 'T'

type Step = 'ask' | 'improve' | 'going' | 'thanks' | 'demo'

/**
 * Encuesta "¿Cómo estuvo tu servicio?". 4-5★ lleva directo a dejar la reseña en Google;
 * 1-3★ pide qué mejorar (privado). Google siempre queda disponible para todos.
 */
function Reviews({ publicId, googleUrl, welcome, onTrack, demo = false }: { publicId: string; googleUrl: string | null; welcome: string; onTrack: Track; demo?: boolean }) {
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [step, setStep] = useState<Step>('ask')
  const [comment, setComment] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (r: number, toGoogle: boolean, extra: { comment?: string; contact?: string } = {}) => {
    if (demo) return
    try { await sendFeedback(publicId, { rating: r, toGoogle, ...extra }) } catch { /* la encuesta no debe bloquear al cliente */ }
  }
  // Se navega en la misma pestaña: así el celular no lo bloquea como ventana emergente.
  const goGoogle = async (r: number, extra: { comment?: string; contact?: string } = {}) => {
    if (!googleUrl) return
    // Vista de prueba: no se sale de la página (el negocio sigue viendo su MiniWeb).
    if (demo) { setStep('demo'); return }
    setStep('going'); setBusy(true)
    onTrack('google')
    await save(r, true, extra)
    window.location.assign(googleUrl)
  }
  const pick = async (n: number) => {
    setRating(n)
    onTrack(`review_stars:${n}`)
    if (n >= 4) {
      if (googleUrl) { await goGoogle(n); return }
      setBusy(true); await save(n, false); setBusy(false); setStep('thanks')
      return
    }
    setStep('improve')
  }
  const shown = hover || rating

  if (step === 'going')
    return (
      <section className="flex flex-col items-center gap-3 py-6 text-center">
        <span className="anim-pop grid size-16 place-items-center rounded-full bg-amber-50 text-amber-400"><Icon name="star" size={36} fill /></span>
        <h2 className="text-xl font-bold">¡Gracias por las {rating} estrellas!</h2>
        <p className="text-[15px] font-semibold">{welcome}</p>
        <p className="flex items-center gap-2 text-sm text-muted"><Icon name="progress_activity" size={16} className="animate-spin" />Abriendo Google para tu reseña…</p>
      </section>
    )

  if (step === 'demo')
    return (
      <section className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="anim-pop grid size-16 place-items-center rounded-full bg-amber-50 text-amber-400"><Icon name="star" size={34} fill /></span>
        <h2 className="mt-1 text-xl font-bold">Aquí tu cliente abre Google</h2>
        <p className="text-sm text-muted">Quien te califica con 4 o 5 estrellas va directo a dejarte su reseña en Google. Quien te da de 1 a 3 te escribe en privado, solo a ti.</p>
      </section>
    )

  if (step === 'thanks')
    return (
      <section className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="anim-pop grid size-16 place-items-center rounded-full bg-green-50 text-success"><Icon name="favorite" size={32} fill /></span>
        <h2 className="mt-1 text-xl font-bold">¡Gracias por tu opinión!</h2>
        <p className="text-sm text-muted">{rating >= 4 ? 'Nos alegra muchísimo que te haya gustado.' : 'La leeremos con atención para mejorar.'}</p>
        <p className="mt-2 text-[15px] font-semibold">{welcome}</p>
      </section>
    )

  return (
    <section className="pb-2">
      <p className="text-center text-[17px] font-semibold">¿Cómo estuvo tu servicio?</p>
      <div className="mt-5 flex justify-center gap-1" role="radiogroup" aria-label="Calificación" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} onClick={() => pick(n)} onMouseEnter={() => setHover(n)} disabled={busy} role="radio" aria-checked={rating === n} aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
            className={`grid size-[54px] cursor-pointer place-items-center rounded-2xl transition-all duration-200 active:scale-90 ${n <= shown ? 'text-amber-400' : 'text-[#C5CAD6]'} ${n === shown ? 'scale-110' : ''}`}>
            <Icon name="star" size={44} fill />
          </button>
        ))}
      </div>
      <p className={`mt-2 h-5 text-center text-sm font-semibold transition-opacity ${shown ? 'text-ink opacity-100' : 'opacity-0'}`}>{RATING_TEXT[shown]}</p>

      {step === 'improve' && (
        <form className="anim-fade-up mt-4 flex flex-col gap-2.5" onSubmit={async e => {
          e.preventDefault(); setBusy(true)
          await save(rating, false, { comment: comment.trim() || undefined, contact: contact.trim() || undefined })
          setBusy(false); setStep('thanks')
        }}>
          <p className="text-center text-[15px] font-semibold">Lamentamos que no fuera perfecto. ¿Qué podemos mejorar?</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={2000} rows={4} placeholder="Cuéntanos qué pasó…"
            className="w-full resize-none rounded-2xl border border-line bg-surface/70 px-4 py-3 text-[15px] outline-none transition focus:border-primary focus:bg-white" />
          <input value={contact} onChange={e => setContact(e.target.value)} maxLength={160} placeholder="WhatsApp o correo (opcional)"
            className="h-12 w-full rounded-2xl border border-line bg-surface/70 px-4 text-[15px] outline-none transition focus:border-primary focus:bg-white" />
          <button type="submit" disabled={busy} className="ui-btn mt-1 h-12 w-full cursor-pointer rounded-2xl bg-gradient-to-r from-[#2F5BFF] to-[#7C3AED] text-[15px] font-semibold text-white disabled:opacity-60">Enviar comentario</button>
          {googleUrl && <button type="button" onClick={() => goGoogle(rating, { comment: comment.trim() || undefined, contact: contact.trim() || undefined })} disabled={busy}
            className="mt-7 cursor-pointer self-center text-center text-[11px] font-normal text-[#B4B9C4] underline-offset-2 hover:underline">Prefiero publicar mi opinión en Google</button>}
        </form>
      )}
    </section>
  )
}

/** Arrastre hacia abajo para cerrar (hojas y visor de fotos), como en iOS. */
function useSwipeDown(onClose: () => void) {
  const [dy, setDy] = useState(0)
  const drag = useRef<{ from: number; dy: number } | null>(null)
  const end = (close: boolean) => { drag.current = null; setDy(0); if (close) onClose() }
  return {
    dy,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.isPrimary) drag.current = { from: e.clientY, dy: 0 } },
      // Al empezar a arrastrar se captura el dedo: así el gesto sigue aunque salga del encabezado (un toque simple sigue siendo clic).
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current
        if (!d) return
        d.dy = Math.max(0, e.clientY - d.from)
        if (d.dy > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* el gesto sigue sin captura */ } }
        setDy(d.dy)
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => { const d = drag.current; if (d) end(Math.max(d.dy, e.clientY - d.from) > 110) },
      onPointerCancel: () => end(false),
    },
  }
}

/** Hoja estilo iOS: sube desde abajo (en celular) o aparece al centro (en pantallas grandes). Se cierra arrastrándola hacia abajo. */
function Sheet({ title, icon, onClose, grouped = false, children }: { title: string; icon?: ReactNode; onClose: () => void; grouped?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])
  const { dy, handlers } = useSwipeDown(onClose)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title} style={{ fontFamily: IOS_FONT }}>
      <button type="button" aria-label="Cerrar" onClick={onClose} className="anim-fade absolute inset-0 cursor-default bg-black/45 backdrop-blur-[6px]" />
      <div className="anim-sheet relative w-full max-w-md">
        <div className={`max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[28px] px-5 pb-[max(env(safe-area-inset-bottom),20px)] text-ink shadow-[0_-12px_40px_-12px_rgba(0,0,0,.35)] sm:rounded-[28px] ${grouped ? 'bg-[#f2f2f7]' : 'bg-white'} ${dy ? '' : 'transition-transform duration-300'}`}
          style={{ transform: dy ? `translateY(${dy}px)` : undefined }}>
          <div {...handlers} className="-mx-5 cursor-grab touch-none select-none px-5 pb-4 pt-2.5">
            <span className="mx-auto mb-3 block h-[5px] w-9 rounded-full bg-[#3c3c43]/25" aria-hidden />
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2.5 text-[24px] font-bold leading-tight tracking-[-0.02em]">{icon}{title}</h2>
              <button type="button" onClick={onClose} onPointerDown={e => e.stopPropagation()} aria-label="Cerrar" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[#007AFF] text-white shadow-[0_4px_12px_-4px_rgba(0,122,255,.6)] transition-colors active:bg-[#0062CC]"><Icon name="close" size={20} /></button>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

/** Foto a pantalla completa: se ajusta a cualquier celular, permite acercar con dos dedos y se cierra tocando fuera, con la X o arrastrando hacia abajo. */
function ImageViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev }
  }, [onClose])
  const { dy, handlers } = useSwipeDown(onClose)
  return (
    <div {...handlers} onClick={onClose} role="dialog" aria-modal="true" aria-label={alt}
      className="anim-fade fixed inset-0 z-[60] grid touch-pan-y place-items-center bg-black pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]"
      style={{ backgroundColor: `rgba(0,0,0,${Math.max(0.35, 0.96 - dy / 500)})` }}>
      <img src={src} alt={alt} referrerPolicy="no-referrer" draggable={false} onClick={e => e.stopPropagation()}
        className={`anim-viewer max-h-full max-w-full select-none object-contain [touch-action:pinch-zoom] ${dy ? '' : 'transition-transform duration-300'}`}
        style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))', transform: dy ? `translateY(${dy}px) scale(${Math.max(0.85, 1 - dy / 1200)})` : undefined }} />
      <button type="button" onClick={onClose} aria-label="Cerrar foto" className="absolute right-4 top-[max(env(safe-area-inset-top),16px)] grid size-10 cursor-pointer place-items-center rounded-full bg-[#007AFF] text-white shadow-[0_4px_14px_-4px_rgba(0,122,255,.7)] transition-colors active:bg-[#0062CC]"><Icon name="close" size={22} /></button>
    </div>
  )
}

/** WiFi de la mini página: red, contraseña, "Conectar WiFi" y "Copiar contraseña", con pasos. */
function WifiSheet({ wifi, publicId, onClose, onTrack }: { wifi: NonNullable<PublicPage['wifi']>; publicId: string; onClose: () => void; onTrack: Track }) {
  const open = wifi.security === 'nopass' || !wifi.password
  return (
    <Sheet title="WiFi" onClose={onClose}>
      <div className="pb-2 pt-1"><ConnectWifi ssid={wifi.ssid} password={open ? null : wifi.password} publicId={publicId} onCopy={() => onTrack('wifi_copy')} onConnect={() => onTrack('wifi_connect')} /></div>
    </Sheet>
  )
}

const promoDate = (until: string) => new Date(`${until}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })

/** Promociones en cuadrícula de 4: imagen, título y descripción. Los cuadros sin promoción dicen "Próximamente". */
function PromosSheet({ promos, onClose, onTrack, onView }: { promos: NonNullable<PublicPage['promos']>; onClose: () => void; onTrack: Track; onView: View }) {
  const [open, setOpen] = useState<number | null>(null)
  const slots: (Promo | null)[] = Array.from({ length: 4 }, (_, i) => promos[i] ?? null)
  const shown = open !== null ? promos[open] : null
  if (shown && open !== null)
    return (
      <Sheet title={`Promoción ${open + 1}`} icon={<button type="button" onClick={() => setOpen(null)} aria-label="Volver a promociones" className="press grid size-9 cursor-pointer place-items-center rounded-full bg-surface text-muted"><Icon name="arrow_back" size={20} /></button>} onClose={onClose}>
        <div className="anim-fade-up flex flex-col gap-3 pb-1">
          {shown.image
            ? <button type="button" onClick={() => onView(fileUrl(shown.image)!, shown.title)} aria-label="Ver la imagen completa" className="relative block cursor-zoom-in overflow-hidden rounded-[22px] transition-opacity active:opacity-80">
                <img src={fileUrl(shown.image)} alt={shown.title} className="aspect-[4/3] w-full object-cover" />
                <span className="absolute bottom-2.5 right-2.5 grid size-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md"><Icon name="open_in_full" size={16} /></span>
              </button>
            : <span className="grid aspect-[4/3] w-full place-items-center rounded-3xl bg-gradient-to-br from-[#fff4e0] to-[#ffe0c2]"><BrandIcon brand="promos" size={72} /></span>}
          <h3 className="text-[22px] font-bold leading-tight">{shown.title}</h3>
          {shown.text && <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#4b5060]">{shown.text}</p>}
          {shown.until && <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-50 px-3 py-1.5 text-[13px] font-semibold text-amber-700"><Icon name="event" size={16} />Hasta el {promoDate(shown.until)}</p>}
        </div>
      </Sheet>
    )
  return (
    <Sheet title="Promociones" grouped onClose={onClose}>
      <div className="grid grid-cols-2 gap-2.5 pb-1">
        {slots.map((p, i) => p ? (
          <button key={i} type="button" onClick={() => { onTrack(`promo:${i + 1}`); setOpen(i) }}
            className="press anim-fade-up relative flex aspect-square cursor-pointer flex-col overflow-hidden rounded-[22px] bg-gradient-to-br from-[#fff4e0] to-[#ffe0c2] text-left shadow-[0_8px_20px_-14px_rgba(15,23,42,.45)]" style={{ '--d': `${i * 0.05}s` } as CSSProperties}>
            {p.image ? <img src={fileUrl(p.image)} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="absolute right-3 top-3"><BrandIcon brand="promos" size={34} /></span>}
            <span className={`relative mt-auto flex flex-col gap-0.5 p-3 ${p.image ? 'bg-gradient-to-t from-black/80 via-black/45 to-transparent pt-10 text-white' : 'text-[#1f2433]'}`}>
              <b className="line-clamp-2 text-[15px] leading-tight">{p.title}</b>
              {p.text && <span className={`line-clamp-2 text-[12px] leading-snug ${p.image ? 'text-white/85' : 'text-[#4b5060]'}`}>{p.text}</span>}
            </span>
          </button>
        ) : (
          <div key={i} className="anim-fade-up flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[22px] bg-white text-center" style={{ '--d': `${i * 0.05}s` } as CSSProperties}>
            <Icon name="hourglass_top" size={26} className="text-[#c7c7cc]" />
            <b className="text-[14px] text-[#3c3c43]">Próximamente</b>
            <span className="px-3 text-[11px] leading-snug text-[#8e8e93]">Nuevas promociones muy pronto</span>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

function SocialSheet({ links, onClose, onTrack }: { links: [PageLink, string][]; onClose: () => void; onTrack: Track }) {
  return (
    <Sheet title="Redes sociales" grouped onClose={onClose}>
      <div className="overflow-hidden rounded-[18px] bg-white">
        {links.map(([k, url], i) => (
          <a key={k} href={url} target="_blank" rel="noreferrer" onClick={() => onTrack(`social:${k}`)} className="anim-fade-up relative flex min-h-[64px] items-center gap-3.5 px-4 py-2.5 transition-colors active:bg-black/[.06]" style={{ '--d': `${i * 0.04}s` } as CSSProperties}>
            {i > 0 && <span aria-hidden className="absolute left-[70px] right-0 top-0 h-px bg-[#3c3c43]/15" />}
            <BrandIcon brand={LINKS[k].brand} size={40} />
            <span className="min-w-0 flex-1"><b className="block text-[17px] font-semibold leading-tight">{LINKS[k].label}</b><span className="block truncate text-[13px] text-[#8e8e93]">{linkHint(k, url)}</span></span>
            <Icon name="chevron_right" size={22} className="shrink-0 text-[#c7c7cc]" />
          </a>
        ))}
      </div>
    </Sheet>
  )
}

/** Foto del negocio: la que subió o, si no hay, la de Google Maps. Mientras tanto, las iniciales. */
function BusinessPhoto({ publicId, page, onView, demo }: { publicId: string; page: PublicPage; onView: View; demo?: boolean }) {
  const [google, setGoogle] = useState<Awaited<ReturnType<typeof businessPhoto>>['photo']>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  // Sin logo: la foto de Google en el círculo, salvo que ya esté de portada (no se repite la misma foto); si no, iniciales.
  useEffect(() => {
    if (page.photo || page.cover || demo) return
    let live = true
    businessPhoto(publicId).then(r => { if (live) setGoogle(r.photo) }).catch(() => { /* quedan las iniciales */ })
    return () => { live = false }
  }, [publicId, page.photo, page.cover, demo])
  const src = fileUrl(page.photo) ?? google?.url
  return (
    <button type="button" disabled={!src || failed || !loaded} onClick={() => src && onView(src, `Logo de ${page.name}`)} aria-label={`Ver el logo de ${page.name}`}
      className="anim-pop relative grid size-[104px] place-items-center overflow-hidden rounded-full bg-white text-[32px] font-bold tracking-tight text-[#2F5BFF] shadow-[0_2px_6px_rgba(0,0,0,.12),0_18px_36px_-14px_rgba(0,0,0,.45)] ring-[3.5px] ring-white transition-transform enabled:cursor-zoom-in enabled:active:scale-95">
      {initials(page.name)}
      {src && !failed && <img src={src} alt={`Foto de ${page.name}`} referrerPolicy="no-referrer" fetchPriority="high" decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={`absolute inset-0 size-full bg-white ${(page.photoFit ?? (page.photo ? 'contain' : 'cover')) === 'contain' ? 'object-contain p-1.5' : 'object-cover'} transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`} />}
    </button>
  )
}

type Panel = 'wifi' | 'promos' | 'reviews' | 'social' | 'loyalty' | 'roulette' | 'menu'

/** Menú de ejemplo de la MiniWeb de prueba. */
const DEMO_MENU = [
  { name: 'Especialidad de la casa', text: 'Tu platillo estrella, con foto y descripción.', price: 145 },
  { name: 'Combo del día', text: 'Bebida + platillo. Cámbialo cuando quieras.', price: 99 },
  { name: 'Postre', text: 'Tus clientes ven precios siempre al día.', price: 65 },
]
type Item = { key: string; brand: Brand; label: string; hint: string; panel?: Panel; href?: string }

/** Fondo de los demás diseños: degradado (o la foto del negocio con un velo oscuro) y luces suaves de color. */
function ThemeBackdrop({ theme, photo }: { theme: MiniTheme; photo: string | null }) {
  if (theme.id === 'light' || theme.id === 'dark') return <Backdrop dark={theme.id === 'dark'} />
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden" style={{ background: theme.bg }}>
      {photo ? (
        <>
          <img src={photo} alt="" className="absolute inset-0 size-full scale-105 object-cover" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.25) 35%,rgba(0,0,0,.45) 100%)' }} />
        </>
      ) : (
        <>
          <div className="absolute -left-24 -top-24 size-[22rem] rounded-full opacity-60 blur-3xl" style={{ background: `radial-gradient(circle,${theme.glow[0]},transparent 70%)` }} />
          <div className="absolute -right-28 top-1/3 size-[20rem] rounded-full opacity-45 blur-3xl" style={{ background: `radial-gradient(circle,${theme.glow[1]},transparent 70%)` }} />
          <div className="absolute -bottom-28 -left-16 size-[22rem] rounded-full opacity-45 blur-3xl" style={{ background: `radial-gradient(circle,${theme.glow[2]},transparent 70%)` }} />
          <div className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: `radial-gradient(${theme.ink === 'light' ? '#fff' : '#000'} 0.6px,transparent 0.7px)`, backgroundSize: '22px 22px', maskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)', WebkitMaskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)' }} />
        </>
      )}
    </div>
  )
}

/** Fondo elegante: degradado marfil, luces suaves de color, ondas doradas finas y un punteado sutil. */
function Backdrop({ dark }: { dark: boolean }) {
  if (dark) return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#0f1424 0%,#0a0e1b 55%,#070a14 100%)' }}>
      <div className="absolute -left-24 -top-24 size-[22rem] rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(circle,#2f4bd6,transparent 70%)' }} />
      <div className="absolute -right-28 top-1/3 size-[20rem] rounded-full opacity-40 blur-3xl" style={{ background: 'radial-gradient(circle,#8b3fd9,transparent 70%)' }} />
      <div className="absolute -bottom-28 -left-16 size-[22rem] rounded-full opacity-40 blur-3xl" style={{ background: 'radial-gradient(circle,#0e8fb8,transparent 70%)' }} />
      <div className="absolute inset-0 opacity-[0.3]" style={{ backgroundImage: 'radial-gradient(#7d8bd6 0.6px,transparent 0.7px)', backgroundSize: '22px 22px', maskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)', WebkitMaskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)' }} />
      <svg className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 390 844" fill="none" strokeLinecap="round" stroke="#8fa2ff" strokeWidth={1}>
        <g strokeOpacity={0.35}>
          <path d="M-20 90C60 20 120 130 200 60S320 10 420 70" />
          <path d="M-20 108C60 38 120 148 200 78S320 28 420 88" strokeOpacity={0.6} />
          <path d="M-20 126C60 56 120 166 200 96S320 46 420 106" strokeOpacity={0.35} />
          <path d="M-20 720C80 780 150 680 240 740S360 790 420 730" />
          <path d="M-20 738C80 798 150 698 240 758S360 808 420 748" strokeOpacity={0.6} />
          <path d="M-20 756C80 816 150 716 240 776S360 826 420 766" strokeOpacity={0.35} />
        </g>
      </svg>
    </div>
  )
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#fbf8f1 0%,#f5eee0 55%,#efe5d2 100%)' }}>
      <div className="absolute -left-24 -top-24 size-[22rem] rounded-full opacity-70 blur-3xl" style={{ background: 'radial-gradient(circle,#f6dca4,transparent 70%)' }} />
      <div className="absolute -right-28 top-1/3 size-[20rem] rounded-full opacity-50 blur-3xl" style={{ background: 'radial-gradient(circle,#c9d9ff,transparent 70%)' }} />
      <div className="absolute -bottom-28 -left-16 size-[22rem] rounded-full opacity-50 blur-3xl" style={{ background: 'radial-gradient(circle,#f5c6d6,transparent 70%)' }} />
      <div className="absolute inset-0 opacity-[0.35]" style={{ backgroundImage: 'radial-gradient(#c8a96a 0.6px,transparent 0.7px)', backgroundSize: '22px 22px', maskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)', WebkitMaskImage: 'linear-gradient(180deg,#000,transparent 45%,transparent 70%,#000)' }} />
      <svg className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 390 844" fill="none" strokeLinecap="round">
        <defs>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e4c98f" />
            <stop offset="0.5" stopColor="#b8914a" />
            <stop offset="1" stopColor="#ecd9a8" />
          </linearGradient>
        </defs>
        <g stroke="url(#gold)" strokeOpacity={0.55} strokeWidth={1}>
          <path d="M-20 90C60 20 120 130 200 60S320 10 420 70" />
          <path d="M-20 108C60 38 120 148 200 78S320 28 420 88" strokeOpacity={0.5} />
          <path d="M-20 126C60 56 120 166 200 96S320 46 420 106" strokeOpacity={0.3} />
          <path d="M-20 720C80 780 150 680 240 740S360 790 420 730" />
          <path d="M-20 738C80 798 150 698 240 758S360 808 420 748" strokeOpacity={0.5} />
          <path d="M-20 756C80 816 150 716 240 776S360 826 420 766" strokeOpacity={0.3} />
        </g>
      </svg>
    </div>
  )
}

/** Página pública del negocio que se abre al tocar o escanear una ClipCard. Pensada para el celular. */
/** `demo`: MiniWeb de prueba (/prueba): no registra clics ni opiniones y muestra ejemplos de menú, ruleta y lealtad. */
export default function MiniPage({ publicId, page, demo = false }: { publicId: string; page: PublicPage; demo?: boolean }) {
  const theme = themeOf(page.theme)
  const dark = theme.cards === 'dark'
  const inkLight = theme.ink === 'light'
  const bgPhoto = theme.id === 'photo' ? fileUrl(page.background ?? null) : null
  const cover = fileUrl(page.cover ?? null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [viewer, setViewer] = useState<{ src: string; alt: string } | null>(null)
  const view: View = (src, alt) => setViewer({ src, alt })
  const links = Object.entries(page.links ?? {}) as [PageLink, string][]
  const items: Item[] = [
    // Sin WiFi en la lista: el negocio les dice a sus clientes dónde están sus placas con el QR del WiFi.
    page.promos?.length && { key: 'promos', brand: 'promos' as Brand, label: 'Promociones', hint: `${page.promos.length} ${page.promos.length === 1 ? 'activa' : 'activas'}`, panel: 'promos' as Panel },
    page.roulette && { key: 'roulette', brand: 'roulette' as Brand, label: 'Gana jugando con la Ruleta', hint: 'Gana premios en este negocio', panel: 'roulette' as Panel },
    page.menu && demo && { key: 'menu', brand: 'menu' as Brand, label: 'Menú Digital', hint: 'Mira platillos y precios', panel: 'menu' as Panel },
    page.menu && !demo && { key: 'menu', brand: 'menu' as Brand, label: 'Menú Digital', hint: 'Mira platillos y precios', href: page.menu.digital ? `/r/${publicId}/menu${window.location.search.includes('src=prueba') ? '?src=prueba' : ''}` : fileUrl(page.menu.url) },
    page.reviews && { key: 'reviews', brand: 'google' as Brand, label: 'Deja una reseña en Google', hint: 'Cuéntanos cómo te fue', panel: 'reviews' as Panel },
    links.length && { key: 'social', brand: 'social' as Brand, label: 'Redes Sociales', hint: links.map(([k]) => LINKS[k].label).join(' · '), panel: 'social' as Panel },
    page.loyalty && { key: 'loyalty', brand: 'loyalty' as Brand, label: 'Tarjeta de lealtad', hint: page.loyalty.reward ? `Junta ${page.loyalty.goal} sellos y gana ${page.loyalty.reward}` : 'Junta sellos y gana premios', panel: 'loyalty' as Panel },
    !page.loyalty && { key: 'loyalty', brand: 'loyalty' as Brand, label: 'Programa de Lealtad', hint: 'Disponible el 15 de diciembre', panel: 'loyalty' as Panel },
  ].filter(Boolean) as Item[]
  const community = page.community ?? page.channel?.url ?? null

  const test = new URLSearchParams(window.location.search).get('src') === 'prueba'
  const onTrack: Track = target => { if (!demo) track(publicId, target, test) }
  const choose = (it: Item) => {
    navigator.vibrate?.(12)
    onTrack(it.key)
    if (it.panel) setPanel(it.panel)
  }

  // Material translúcido (vidrio) de las tarjetas y texto secundario, según el diseño.
  const glass = dark ? 'bg-[#1c1c1e]/70 text-white ring-1 ring-white/10 shadow-[0_10px_30px_-18px_rgba(0,0,0,.8)]' : 'bg-white/85 text-[#1c1c1e] ring-1 ring-black/[.04] shadow-[0_10px_30px_-18px_rgba(15,23,42,.35)]'
  const sub = dark ? 'text-[#ebebf5]/60' : 'text-[#3c3c43]/60'
  const groups = [items].filter(g => g.length)

  return (
    <div className={`relative min-h-dvh overflow-hidden ${dark ? 'bg-[#0a0e1b] text-white' : 'bg-[#f5eee0] text-[#1f2433]'}`} style={{ WebkitTapHighlightColor: 'transparent', fontFamily: IOS_FONT }}>
      <ThemeBackdrop theme={theme} photo={bgPhoto} />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),24px)]">
        <header className="anim-fade-up flex flex-col items-center text-center">
          {/* Portada de orilla a orilla (también bajo la barra del teléfono): se adapta al alto de la pantalla y se desvanece hacia el fondo. Al tocarla se ve completa. */}
          <button type="button" disabled={!cover} onClick={() => cover && view(cover, `Portada de ${page.name}`)} aria-label="Ver la foto de portada"
            className="relative -mx-5 block aspect-[16/10] max-h-[42dvh] w-[calc(100%+2.5rem)] overflow-hidden [mask-image:linear-gradient(#000_74%,transparent)] enabled:cursor-zoom-in sm:mx-0 sm:mt-4 sm:w-full sm:rounded-[28px] sm:[mask-image:none]"
            style={{ background: `linear-gradient(135deg,${theme.glow[0]},${theme.glow[1]} 55%,${theme.glow[2]})` }}>
            {cover && <img src={cover} alt={`Portada de ${page.name}`} fetchPriority="high" decoding="async" onLoad={e => e.currentTarget.style.opacity = '1'} style={{ opacity: 0 }} className="absolute inset-0 size-full object-cover transition-opacity duration-300" />}
            <span aria-hidden className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent" />
          </button>
          <div className="-mt-[60px]"><BusinessPhoto publicId={publicId} page={page} onView={view} demo={demo} /></div>
          <h1 className={`mt-3.5 text-balance text-[clamp(22px,6.6vw,28px)] font-bold leading-[1.15] tracking-[-0.022em] ${inkLight ? 'text-white [text-shadow:0_2px_12px_rgba(0,0,0,.35)]' : 'text-[#1c1c1e]'}`}>{page.name}</h1>
        </header>

        {/* Lista agrupada estilo iOS: un solo grupo en este orden: promociones, menú, reseñas, redes y lealtad. */}
        <nav className="mt-6 flex flex-col gap-4" aria-label="Opciones del negocio">
          {groups.map((group, g) => (
            <div key={g} className={`anim-fade-up overflow-hidden rounded-[22px] backdrop-blur-xl ${glass}`} style={{ '--d': `${0.1 + g * 0.08}s` } as CSSProperties}>
              {group.map((it, i) => {
                const cls = `relative flex min-h-[66px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left transition-colors ${dark ? 'active:bg-white/10' : 'active:bg-black/[.06]'}`
                const inner = (
                  <>
                    {i > 0 && <span aria-hidden className={`absolute left-[70px] right-0 top-0 h-px ${dark ? 'bg-white/10' : 'bg-[#3c3c43]/15'}`} />}
                    <BrandIcon brand={it.brand} size={40} />
                    <span className="min-w-0 flex-1"><b className="block text-[17px] font-semibold leading-tight tracking-[-0.01em]">{it.label}</b><span className={`mt-0.5 block truncate text-[13px] ${sub}`}>{it.hint}</span></span>
                    <Icon name={it.href ? 'open_in_new' : 'chevron_right'} size={it.href ? 18 : 22} className={`shrink-0 ${dark ? 'text-white/30' : 'text-[#c7c7cc]'}`} />
                  </>
                )
                return it.href
                  ? <a key={it.key} href={it.href} target="_blank" rel="noreferrer" onClick={() => onTrack(it.key)} className={cls}>{inner}</a>
                  : <button key={it.key} type="button" onClick={() => choose(it)} className={cls}>{inner}</button>
              })}
            </div>
          ))}
        </nav>
        {/* Botón aparte, debajo de la lista: Comunidad de WhatsApp del negocio. */}
        {community && (
          <a href={community} target="_blank" rel="noreferrer" onClick={() => onTrack('whatsapp_channel')}
            className="anim-fade-up press mt-4 flex items-center gap-3.5 rounded-[22px] bg-[#25D366] px-4 py-3.5 text-left text-[15px] font-semibold leading-snug text-white shadow-[0_10px_30px_-14px_rgba(37,211,102,.7)] active:opacity-85">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white"><BrandIcon brand="whatsapp" size={30} /></span>
            <span>Regístrate a la Comunidad “{page.name}”, para recibir invitaciones y promociones</span>
          </a>
        )}
        {!items.length && <p className={`mt-10 rounded-3xl p-6 text-center text-sm shadow-sm ${dark ? 'bg-[#161c30] text-[#a9b1c9]' : 'bg-white text-[#4b5060]'}`}>Este negocio está preparando su página. Vuelve pronto.</p>}

        <a href="https://example.com/?src=minisitio" target="_blank" rel="noopener" className={`press mx-auto mt-auto flex min-h-11 items-center justify-center gap-1.5 px-3 pt-10 text-[13px] transition-colors ${inkLight ? 'text-white/75 hover:text-white' : 'text-[#6b7080] hover:text-[#1f2433]'}`}>
          <Icon name="contactless" size={16} className={inkLight ? 'text-white' : 'text-[#6c9ce0]'} />Hecho con <b className={inkLight ? 'text-white' : 'text-[#1f2433]'}>ClipCard</b>
        </a>
      </div>

      {panel === 'wifi' && page.wifi && <WifiSheet wifi={page.wifi} publicId={publicId} onClose={() => setPanel(null)} onTrack={onTrack} />}
      {panel === 'promos' && page.promos && <PromosSheet promos={page.promos} onClose={() => setPanel(null)} onTrack={onTrack} onView={view} />}
      {panel === 'social' && <SocialSheet links={links} onClose={() => setPanel(null)} onTrack={onTrack} />}
      {panel === 'roulette' && page.roulette && (
        <Sheet title="Juega la Ruleta" icon={<BrandIcon brand="roulette" size={30} className="shrink-0" />} onClose={() => setPanel(null)}>
          <RouletteWheel publicId={publicId} slices={page.roulette.slices} title={page.roulette.title} business={page.name} frequency={page.roulette.frequency} onSpin={() => onTrack('roulette_spin')} demo={demo}
            channel={page.channel?.afterSpin ? page.channel : !page.channel && community ? { url: community, message: `Únete a la Comunidad de ${page.name} para recibir invitaciones y promociones` } : null} onChannel={() => onTrack('whatsapp_channel')} />
        </Sheet>
      )}
      {panel === 'menu' && demo && (
        <Sheet title="Menú Digital" icon={<BrandIcon brand="menu" size={30} className="shrink-0" />} onClose={() => setPanel(null)}>
          <p className="pb-3 text-center text-[13px] text-[#6b7080]">Ejemplo: así verán tus clientes tu menú, con fotos, precios y un asistente que les recomienda qué pedir.</p>
          <div className="flex flex-col gap-2.5">
            {DEMO_MENU.map(m => (
              <div key={m.name} className="flex items-center gap-3 rounded-2xl bg-[#f3f4f6] p-3 text-left text-[#1c1c1e]">
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white"><BrandIcon brand="menu" size={30} /></span>
                <span className="min-w-0 flex-1"><b className="block text-[15px]">{m.name}</b><span className="block text-[13px] text-[#6b7080]">{m.text}</span></span>
                <b className="text-[15px]">${m.price}</b>
              </div>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'loyalty' && page.loyalty && demo && (
        <Sheet title="Tarjeta de lealtad" onClose={() => setPanel(null)}>
          <div className="flex flex-col items-center gap-4 px-1 py-3 text-center">
            <p className="text-[15px] font-semibold">Junta {page.loyalty.goal} sellos y gana {page.loyalty.reward}</p>
            <StampGrid stamps={3} goal={page.loyalty.goal} size={22} />
            <p className="text-[13px] text-[#6b7080]">Tus clientes se registran con su nombre y WhatsApp, y tú les pones un sello en cada visita desde tu celular.</p>
          </div>
        </Sheet>
      )}
      {panel === 'loyalty' && page.loyalty && !demo && (
        <Sheet title="Tarjeta de lealtad" onClose={() => setPanel(null)}>
          <LoyaltyJoin publicId={publicId} business={page.name} goal={page.loyalty.goal} reward={page.loyalty.reward} />
        </Sheet>
      )}
      {panel === 'loyalty' && !page.loyalty && (
        <Sheet title="Programa de lealtad" onClose={() => setPanel(null)}>
          <div className="flex flex-col items-center gap-3 px-2 py-6 text-center">
            <BrandIcon brand="loyalty" size={56} />
            <b className="text-[17px]">Disponible el 15 de diciembre</b>
            <p className="text-[14px] text-[#6b7080]">A partir del 15 de diciembre podrás juntar sellos y ganar premios en este negocio.</p>
          </div>
        </Sheet>
      )}
      {panel === 'reviews' && page.reviews && (
        <Sheet title="Deja una reseña en Google" icon={<BrandIcon brand="google" size={30} className="shrink-0" />} onClose={() => setPanel(null)}>
          <Reviews publicId={publicId} googleUrl={page.reviews.googleUrl} welcome={page.welcomeMessage || WELCOME_DEFAULT} onTrack={onTrack} demo={demo} />
        </Sheet>
      )}
      {viewer && <ImageViewer src={viewer.src} alt={viewer.alt} onClose={() => setViewer(null)} />}
    </div>
  )
}
