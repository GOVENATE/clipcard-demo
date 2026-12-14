import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useParams } from 'react-router-dom'
import { Icon, Logo } from '../../components/ui'
import { qrSvg } from '../../components/ui/qr'
import { loyaltyCard } from '../../api/admin'
import { StampGrid } from '../../components/loyalty/StampGrid'
import { LEVEL_COLOR } from '../../components/loyalty/levels'
import { fileUrl } from '../../api/client'
import type { LoyaltyCardData } from '../../api/types'
import { themeOf } from '../../components/page/themes'

/** Link para que el cliente se mande su tarjeta a su propio chat de WhatsApp ("Mensaje para ti") y la tenga siempre a la mano. */
const whatsappSelf = (business: string, url: string, community: string | null) =>
  `https://wa.me/?text=${encodeURIComponent(`Mi tarjeta de lealtad de ${business} 🎟️\n${url}${community ? `\n\nComunidad de ${business} (promociones y avisos):\n${community}` : ''}`)}`

const MEDAL: Record<string, string> = { bronce: '🥉', plata: '🥈', oro: '🥇' }

// Tarjeta de lealtad digital del cliente: sus sellos, el QR que escanea el negocio y el botón para guardarla en su WhatsApp.
export default function LoyaltyCard() {
  const { publicId = '', token = '' } = useParams()
  const [card, setCard] = useState<LoyaltyCardData | null>(null)
  const [failed, setFailed] = useState(false)
  // Cuando el negocio le suma un sello, la tarjeta (que se refresca sola) lo anima y muestra un aviso.
  const params = new URLSearchParams(window.location.search)
  const joined = params.get('nuevo') === '1'
  const gift = Number(params.get('regalo') ?? 0)
  // Al unirse, los sellos de regalo caen uno tras otro.
  const [fresh, setFresh] = useState<number | number[] | null>(() => (gift > 0 ? Array.from({ length: gift }, (_, i) => i) : null))
  const [levelUp, setLevelUp] = useState<string | null>(null)
  const prev = useRef<{ stamps: number; rewards: number } | null>(null)

  useEffect(() => {
    const load = () => loyaltyCard(publicId, token).then(c => {
      const p = prev.current
      if (p && c.stamps > p.stamps) { setFresh(c.stamps - 1); navigator.vibrate?.([30, 40, 60]) }
      // Canjeó su premio: si con eso subió de nivel, se celebra.
      if (p && c.rewards > p.rewards) { setFresh(null); if (c.level.key !== levelOf(p.rewards)) { setLevelUp(c.level.name); navigator.vibrate?.([40, 60, 40, 60, 120]) } }
      prev.current = { stamps: c.stamps, rewards: c.rewards }
      setCard(c); document.title = `Mi tarjeta · ${c.business.name}`
    }).catch(() => setFailed(true))
    void load()
    // Se refresca sola mientras está abierta: el negocio suma el sello desde su panel y aquí se ve al momento.
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load() }, 8000)
    const onVis = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [publicId, token])

  const svg = useMemo(() => (card ? qrSvg(card.url, { center: '-' }) : ''), [card])

  if (failed) return (
    <div className="grid min-h-dvh place-items-center bg-white p-6 text-center">
      <div className="flex flex-col items-center gap-3"><Icon name="loyalty" size={36} className="text-neutral-400" /><p className="font-semibold">Esta tarjeta no está disponible.</p><Logo /></div>
    </div>
  )
  if (!card) return <div className="grid min-h-dvh place-items-center bg-white"><Icon name="progress_activity" className="animate-spin text-neutral-400" /></div>

  const theme = themeOf(card.business.theme ?? 'light')
  const dark = theme.id === 'dark' || theme.id === 'photo' || (theme.id.startsWith('c:') && theme.ink === 'light')
  const vars = (dark
    ? { '--m-bg': '#000000', '--m-soft': '#161616', '--m-line': 'rgba(255,255,255,.1)', '--m-text': '#ffffff', '--m-muted': '#a3a3a3' }
    : { '--m-bg': '#ffffff', '--m-soft': '#f3f3f3', '--m-line': 'rgba(0,0,0,.08)', '--m-text': '#000000', '--m-muted': '#6b6b6b' }) as CSSProperties
  const photo = fileUrl(card.business.photo)
  const accent = LEVEL_COLOR[card.level.key]
  const left = card.goal - card.stamps

  return (
    <div className="min-h-dvh bg-[var(--m-bg)] text-[var(--m-text)] antialiased" style={vars}>
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 pb-10 pt-6">
        <header className="flex items-center gap-3">
          {photo
            ? <img src={photo} alt="" className="size-12 rounded-full object-cover ring-1 ring-[var(--m-line)]" />
            : <div className="grid size-12 place-items-center rounded-full bg-[var(--m-soft)] text-[18px] font-bold">{card.business.name.slice(0, 1)}</div>}
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-bold leading-tight">{card.business.name}</h1>
            <p className="text-[13px] text-[var(--m-muted)]">Tarjeta de lealtad</p>
          </div>
        </header>

        {joined && (
          <div className="flex items-start gap-3 rounded-2xl bg-[#25D366]/12 px-4 py-3 text-[14px]">
            <Icon name="check_circle" size={22} fill className="shrink-0 text-[#25D366]" />
            <p><b>¡Listo, ya eres miembro!</b>{gift > 0 && <> Te regalamos <b>{gift} sellos</b> de bienvenida.</>} Guárdala en tu WhatsApp para tenerla siempre a la mano.</p>
          </div>
        )}

        {joined && card.community && <CommunityButton url={card.community} business={card.business.name} />}

        {levelUp && (
          <div className="anim-pop relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3 text-white" style={{ background: accent }}>
            <span className="text-[30px] leading-none">{MEDAL[card.level.key]}</span>
            <p className="text-[14px]"><b className="block text-[16px]">¡Subiste a nivel {levelUp}!</b>Gracias por ser cliente frecuente.</p>
          </div>
        )}

        {card.paused && (
          <div className="flex items-start gap-3 rounded-2xl bg-amber-100 px-4 py-3 text-[14px] text-amber-950">
            <Icon name="pause_circle" size={22} fill className="shrink-0" />
            <p><b>El programa está en pausa.</b> Tus sellos siguen guardados; podrás seguir juntando cuando {card.business.name} lo reactive.</p>
          </div>
        )}

        {/* Tarjeta con sellos */}
        <section className="rounded-3xl bg-[var(--m-soft)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] text-[var(--m-muted)]">Hola{card.member.name ? `, ${card.member.name.split(' ')[0]}` : ''}</p>
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold text-white" style={{ background: accent }}>{MEDAL[card.level.key]} {card.level.name}</span>
          </div>
          <p className="mt-0.5 text-[22px] font-bold leading-tight">{card.stamps} de {card.goal} sellos</p>
          <div className="mt-4">
            <StampGrid stamps={card.stamps} goal={card.goal} fresh={fresh} accent={accent} empty="border-[var(--m-line)] text-[var(--m-muted)]" />
          </div>
          {typeof fresh === 'number' && <p key={card.stamps} className="anim-pop mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#ff6b4a] px-3 py-2 text-[14px] font-semibold text-white"><Icon name="approval" size={18} fill />¡Nuevo sello! Gracias por tu visita</p>}
          <div className="mt-4 flex items-center gap-2 border-t border-[var(--m-line)] pt-3 text-[14px]">
            <Icon name="redeem" size={18} />
            <span className="min-w-0 flex-1"><span className="text-[var(--m-muted)]">Premio: </span><b>{card.reward}</b></span>
          </div>
          {card.complete
            ? <p className="mt-3 rounded-xl bg-[#e11900] px-3 py-2.5 text-center text-[14px] font-semibold text-white">¡Ganaste! Muestra esta tarjeta para canjear tu premio.</p>
            : <p className="mt-2 text-[13px] text-[var(--m-muted)]">Te {left === 1 ? 'falta 1 sello' : `faltan ${left} sellos`} para tu premio.{card.rewards > 0 && ` Ya has ganado ${card.rewards}.`}</p>}
          {card.extra > 0 && <p className="mt-2 text-[13px] font-semibold" style={{ color: accent }}>+{card.extra} {card.extra === 1 ? 'sello guardado' : 'sellos guardados'} para tu siguiente tarjeta.</p>}
          {card.level.next && (
            <p className="mt-2 text-[13px] text-[var(--m-muted)]">{card.level.toNext === 1 ? 'Llena 1 tarjeta más' : `Llena ${card.level.toNext} tarjetas más`} para ser nivel <b className="text-[var(--m-text)]">{card.level.next}</b>.</p>
          )}
        </section>

        {/* QR que escanea el negocio */}
        <section className="flex flex-col items-center gap-2 text-center">
          <div className="w-56 rounded-2xl bg-white p-3 [&>svg]:block [&>svg]:size-full" role="img" aria-label="Código QR de tu tarjeta" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="font-mono text-[13px] tracking-[0.2em] text-[var(--m-muted)]">{card.member.token}</p>
          <p className="text-[13px] text-[var(--m-muted)]">Muéstralo al pagar para que te sumen tu sello.</p>
        </section>

        {!joined && card.community && <CommunityButton url={card.community} business={card.business.name} />}

        <a href={whatsappSelf(card.business.name, card.url, card.community)} target="_blank" rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] py-3.5 text-[15px] font-semibold text-white">
          <Icon name="chat" size={20} fill />Agregar a mi WhatsApp
        </a>

        <footer className="mt-4 flex justify-center opacity-60"><Logo /></footer>
      </main>
    </div>
  )
}

/** Nivel (clave) según tarjetas llenas; igual que en el servidor: Bronce 0, Plata 1, Oro 3+. */
const levelOf = (rewards: number) => (rewards >= 3 ? 'oro' : rewards >= 1 ? 'plata' : 'bronce')

/** Botón para unirse a la Comunidad de WhatsApp del negocio (avisos, promociones y recordatorios). */
function CommunityButton({ url, business }: { url: string; business: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border-2 border-[#25D366] px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#25D366] text-white"><Icon name="groups" size={22} fill /></span>
      <span className="min-w-0 flex-1"><b className="block text-[15px] leading-tight">Unirme a la Comunidad de {business}</b><span className="text-[13px] text-[var(--m-muted)]">Avisos, promociones y recordatorios</span></span>
      <Icon name="chevron_right" size={20} className="text-[var(--m-muted)]" />
    </a>
  )
}
