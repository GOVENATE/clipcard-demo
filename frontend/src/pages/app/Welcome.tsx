import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Icon, Input } from '../../components/ui'
import { claimCard } from '../../api/app'

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')

/**
 * Lo primero al terminar de crear la cuenta: agregar su ClipCard con el ID y la clave que le mandaron.
 * Si aún no la tiene, la puede saltar y agregarla después desde "Programar ClipCard".
 */
export default function Welcome() {
  const navigate = useNavigate()
  const [id, setId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const ready = clean(id).length >= 4 && clean(code).length >= 10

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true); setError(null)
    try {
      const card = await claimCard(clean(code), clean(id))
      setDone(card.business || card.name || clean(id))
      navigator.vibrate?.(80)
      setTimeout(() => navigate('/app', { replace: true }), 1600)
    } catch (err) { setError((err as Error).message) }
    setBusy(false)
  }

  if (done) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <div className="anim-pop grid size-24 place-items-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30"><Icon name="check" size={54} /></div>
      <h1 className="anim-fade-up text-2xl font-bold">¡Tu ClipCard ya está en tu cuenta!</h1>
      <p className="anim-fade-up text-muted">{done} · Te llevamos a tu panel…</p>
    </div>
  )

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 py-4">
      <div className="text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary-soft text-primary"><Icon name="credit_card" size={34} /></span>
        <h1 className="mt-3 text-[26px] font-bold leading-tight">¡Bienvenido a ClipCard!</h1>
        <p className="mt-1 text-[15px] text-muted">Agrega tu tarjeta para empezar. Escribe el ID y la clave que te mandamos por WhatsApp.</p>
      </div>

      <form onSubmit={add} className="flex flex-col gap-3 rounded-3xl bg-white p-5 ring-1 ring-line">
        <Input label="ID de tu tarjeta" placeholder="Ej. NFUJ9M" value={id} maxLength={12} autoCapitalize="characters" autoCorrect="off" inputMode="text"
          style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 20, letterSpacing: '0.12em' }}
          onChange={e => { setId(e.target.value.toUpperCase()); setError(null) }} />
        <Input label="Clave" placeholder="Ej. PF7Q-NMGL-JX" value={code} maxLength={20} autoCapitalize="characters" autoCorrect="off" autoComplete="one-time-code" inputMode="text"
          style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 20, letterSpacing: '0.12em' }}
          onChange={e => { setCode(e.target.value.toUpperCase()); setError(null) }} />
        <p className="-mt-1 text-[13px] text-muted">Puedes escribir la clave con o sin rayitas.</p>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
        <Button full size="lg" type="submit" icon="check" loading={busy} disabled={!ready}>Agregar mi tarjeta</Button>
      </form>

      <button type="button" onClick={() => navigate('/app', { replace: true })} className="mx-auto cursor-pointer px-4 py-2 text-[15px] font-semibold text-muted">
        Aún no tengo mi tarjeta · Omitir
      </button>
      <p className="-mt-3 text-center text-[12px] text-muted">La puedes agregar después desde "Programar ClipCard".</p>
    </div>
  )
}
