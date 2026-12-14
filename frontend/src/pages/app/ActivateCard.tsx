import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Icon, Input } from '../../components/ui'
import { claimCard, myCards } from '../../api/app'

/**
 * Pone la clave en formato XXXX-XXXX-XX mientras escribe o pega. Si pega un mensaje entero ("Tu clave es abcd-efgh-jk"),
 * toma solo la clave.
 */
function formatCode(text: string) {
  const up = text.toUpperCase()
  const letters = up.replace(/[^A-Z0-9]/g, '')
  // En un mensaje largo se busca primero la clave con rayitas (ABCD-EFGH-JK) y si no, 10 caracteres seguidos.
  const found = letters.length > 10 ? (up.match(/\b[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}\b/) ?? up.match(/\b[A-Z0-9]{10}\b/)) : null
  const raw = (found ? found[0] : letters).replace(/[^A-Z0-9]/g, '').slice(0, 10)
  return [raw.slice(0, 4), raw.slice(4, 8), raw.slice(8)].filter(Boolean).join('-')
}

/**
 * Lo que escribe a mano: se respeta tal cual (con o sin rayitas, en mayúsculas). Si pega un mensaje entero, se toma solo la clave.
 * Al activar se le quitan rayitas y espacios.
 */
function typed(text: string) {
  const up = text.toUpperCase()
  if (up.replace(/[^A-Z0-9]/g, '').length > 10) return formatCode(up)
  return up.replace(/[^A-Z0-9 -]/g, '')
}

/** "Este es tu ID": el cliente obtiene su clave en la app, la confirma y su ClipCard queda vinculada a su cuenta. */
export default function ActivateCard() {
  const { publicId = '' } = useParams()
  const id = publicId.toUpperCase()
  const navigate = useNavigate()
  const raw = useSearchParams()[0].get('plan')
  const plan = raw === 'Máster' || raw === 'Plus' ? raw : undefined
  // La clave puede venir en el enlace que mandó el vendedor.
  const [code, setCode] = useState(() => formatCode(new URLSearchParams(window.location.search).get('clave') ?? ''))
  // Con la clave en el enlace la tarjeta ya viene configurada por el vendedor: solo falta registrarla como suya.
  const [fromLink] = useState(() => !!new URLSearchParams(window.location.search).get('clave'))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const next = `/app/programar?serie=${encodeURIComponent(id)}`

  // Si ya es suya, no hay nada que activar: directo a configurarla.
  useEffect(() => { myCards().then(l => { if (l.some(c => c.publicId === id)) navigate(fromLink ? '/app' : next, { replace: true }) }).catch(() => {}) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function activate(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      await claimCard(code.replace(/[^A-Za-z0-9]/g, ""), id, plan)
      setDone(true); navigator.vibrate?.(80)
      // Piloto: no se pide tarjeta bancaria. La tarjeta ya viene configurada por el vendedor: directo a su panel.
      setTimeout(() => navigate('/app', { replace: true }), 1300)
    } catch (err) { setError((err as Error).message) }
    setBusy(false)
  }
  const clean = code.replace(/[^A-Za-z0-9]/g, '')
  // Pegar del portapapeles: aunque copie el mensaje completo de WhatsApp, se toma solo la clave.
  const canPaste = typeof navigator.clipboard?.readText === 'function'
  const paste = async () => { try { setCode(formatCode(await navigator.clipboard.readText())); setError(null) } catch { /* sin permiso: que la escriba */ } }

  if (done) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <div className="anim-pop grid size-24 place-items-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30"><Icon name="check" size={54} /></div>
      <h1 className="anim-fade-up text-2xl font-bold">¡Tu ClipCard es tuya!</h1>
      <p className="anim-fade-up text-muted">Ya está en tu cuenta. Te llevamos a tu panel…</p>
    </div>
  )

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 py-4">
      <div className="text-center">
        <p className="text-[15px] text-muted">Este es el ID de tu ClipCard</p>
        <p className="anim-pop mt-2 inline-block rounded-2xl bg-white px-6 py-3 font-mono text-[34px] font-bold tracking-[0.2em] text-ink ring-1 ring-line">{id}</p>
        {plan && <p className="mt-2 flex items-center justify-center gap-1.5 text-[14px] font-semibold text-primary"><Icon name="web" size={18} />Clip{plan} · prueba piloto sin costo</p>}
      </div>
      {fromLink ? (
        <form onSubmit={activate} className="flex flex-col gap-3 rounded-3xl bg-white p-5 text-center ring-1 ring-line">
          <p className="text-[15px] text-muted">Tu tarjeta ya está configurada y funcionando. Solo regístrala en tu cuenta.</p>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
          <Button full size="lg" type="submit" icon="check" loading={busy}>Activar mi ClipCard</Button>
        </form>
      ) : (
      <form onSubmit={activate} className="flex flex-col gap-3 rounded-3xl bg-white p-5 ring-1 ring-line">
        <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white"><Icon name="key" size={22} /></span><b className="text-[17px]">Ingresa tu clave de activación</b></div>
        <p className="text-[14px] text-muted">Es la clave que te mandó tu vendedor o la persona que te dio la tarjeta (por WhatsApp o mensaje). Puedes escribirla con o sin rayitas.</p>
        <Input label="Clave de activación" placeholder="XXXX-XXXX-XX" value={code} maxLength={30} autoCapitalize="characters" autoCorrect="off" autoComplete="one-time-code" inputMode="text"
          style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 20, letterSpacing: '0.12em' }}
          onChange={e => { setCode(typed(e.target.value)); setError(null) }} error={error ?? undefined} />
        {canPaste && <button type="button" onClick={paste} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-[15px] font-semibold text-primary active:bg-surface"><Icon name="content_paste" size={18} />Pegar la clave que me mandaron</button>}
        <Button full size="lg" type="submit" icon="check" loading={busy} disabled={clean.length < 10}>Activar mi ClipCard</Button>
      </form>
      )}
    </div>
  )
}
