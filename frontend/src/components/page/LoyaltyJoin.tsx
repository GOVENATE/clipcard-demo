import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandIcon, Icon } from '../ui'
import { joinLoyalty } from '../../api/admin'

const KEY = (publicId: string) => `clip-loyalty-${publicId}`
const saved = (publicId: string) => { try { return localStorage.getItem(KEY(publicId)) } catch { return null } }

/** Panel de la mini página: el cliente se une con su nombre y WhatsApp y le llega su tarjeta digital. */
export function LoyaltyJoin({ publicId, business, goal, reward }: { publicId: string; business: string; goal: number; reward: string | null }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const mine = saved(publicId)
  // `regalo` = sellos de bienvenida que le acabamos de dar: la tarjeta los anima al abrir.
  const open = (token: string, nuevo = false, regalo = 0) => navigate(`/r/${publicId}/lealtad/${token}${nuevo ? `?nuevo=1${regalo ? `&regalo=${regalo}` : ''}` : ''}`)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setErr('Escribe tu nombre.'); return }
    if (phone.replace(/\D/g, '').length < 10) { setErr('Escribe tu WhatsApp a 10 dígitos.'); return }
    setBusy(true); setErr(null)
    try {
      const r = await joinLoyalty(publicId, name.trim(), phone)
      try { localStorage.setItem(KEY(publicId), r.token) } catch { /* sin almacenamiento: igual le llega por WhatsApp */ }
      open(r.token, true, r.welcome)
    } catch (ex) {
      setErr((ex as { message?: string }).message ?? 'No se pudo. Intenta de nuevo.')
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-1 pb-2 pt-1">
      <div className="flex items-center gap-3">
        <BrandIcon brand="loyalty" size={48} className="shrink-0" />
        <p className="text-[14px] leading-snug text-[#6b7080]">Junta <b className="text-[#0f172a]">{goal} sellos</b> en {business} y gana <b className="text-[#0f172a]">{reward ?? 'un premio'}</b>. <b className="text-[#0f172a]">¡Al unirte te regalamos 2 sellos!</b></p>
      </div>
      {mine && (
        <button type="button" onClick={() => open(mine)} className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0f172a] py-3 text-[15px] font-semibold text-white">
          <Icon name="loyalty" size={20} />Ver mi tarjeta
        </button>
      )}
      <form onSubmit={submit} className="flex flex-col gap-2.5">
        <input value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="given-name" placeholder="Tu nombre" aria-label="Tu nombre"
          className="rounded-xl border border-[#e3e6ee] px-4 py-3 text-[15px] outline-none focus:border-[#0f172a]" />
        <input value={phone} onChange={e => setPhone(e.target.value.replace(/[^\d\s+]/g, '').slice(0, 16))} inputMode="tel" autoComplete="tel-national" placeholder="Tu WhatsApp (10 dígitos)" aria-label="Tu WhatsApp"
          className="rounded-xl border border-[#e3e6ee] px-4 py-3 text-[15px] outline-none focus:border-[#0f172a]" />
        {err && <p className="text-[13px] text-[#e11900]">{err}</p>}
        <button disabled={busy} className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#25D366] py-3.5 text-[15px] font-semibold text-white disabled:opacity-60">
          <Icon name={busy ? 'progress_activity' : 'chat'} size={20} className={busy ? 'animate-spin' : ''} />{mine ? 'Recuperar con mi WhatsApp' : 'Unirme y recibir mi tarjeta'}
        </button>
        <p className="text-center text-[12px] text-[#6b7080]">Solo usamos tu número para tu tarjeta de este negocio.</p>
      </form>
    </div>
  )
}
