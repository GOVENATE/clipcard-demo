import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon, Logo } from '../../components/ui'
import { recordScan, type ScanResult } from '../../api/admin'
import { fileUrl } from '../../api/client'
import MiniPage from './MiniPage'
import RouletteLanding from './RouletteLanding'
import { VendorActivate } from '../../components/scan/VendorActivate'
import { ReadyToActivate } from '../../components/scan/ReadyToActivate'
import { useAuth } from '../../auth/useAuth'
import { ConnectWifi } from '../../components/page/ConnectWifi'

const INACTIVE = {
  Pausada: { icon: 'pause_circle', title: 'Esta ClipCard está en pausa', text: 'El negocio está renovando su servicio. Intenta de nuevo más tarde.' },
  // Pasaron los 30 días gratis desde que se activó y nadie la registró.
  Prueba: { icon: 'hourglass_disabled', title: 'Terminó la prueba gratis de 30 días', text: 'Esta ClipCard está en pausa. ¿Es tuya? Regístrala con la clave que te dio tu vendedor y vuelve a funcionar.' },
  Desactivada: { icon: 'block', title: 'Esta ClipCard está desactivada', text: 'Su dueño la pausó por ahora. Intenta de nuevo más tarde.' },
  other: { icon: 'nfc', title: 'Esta ClipCard aún no está activa', text: 'Si es tuya, actívala y elige a dónde lleva.' },
} as const

/** Tarjeta WiFi: red, contraseña, "Conectar WiFi" y "Copiar contraseña", con pasos. */
function WifiView({ ssid, password, publicId }: { ssid: string; password: string | null; publicId: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#F2F2F7] px-5 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        <div className="anim-fade-up w-full rounded-[28px] bg-white px-6 pb-6 pt-9 shadow-[0_1px_2px_rgba(0,0,0,.04),0_18px_40px_-24px_rgba(0,0,0,.18)]">
          <ConnectWifi ssid={ssid} password={password} publicId={publicId} auto />
        </div>
        <Logo />
      </div>
    </div>
  )
}

// Página pública a la que apuntan el NFC y el QR: registra el escaneo y redirige al destino.
export default function ScanLanding() {
  const { publicId = '' } = useParams()
  const [params] = useSearchParams()
  const [result, setResult] = useState<ScanResult | null>(null)
  const { user } = useAuth()
  const seller = user?.role === 'vendor' || user?.role === 'admin'
  const done = useRef(false)

  useEffect(() => {
    if (done.current) return
    done.current = true
    recordScan(publicId, params.get('src'), params.get('t') !== '0')
      .catch((): ScanResult => ({ kind: 'notfound' }))
      .then(r => {
        if (r.kind === 'redirect') window.location.replace(r.url)
        // Portada y logo: el navegador empieza a bajarlos ya (y la próxima vez salen de su caché al instante).
        if (r.kind === 'page') for (const u of [r.page.cover, r.page.photo]) if (u) { const img = new Image(); img.fetchPriority = 'high'; img.src = fileUrl(u)! }
        setResult(r)
      })
  }, [publicId, params])

  if (result?.kind === 'page' && result.mode === 'roulette') return <RouletteLanding publicId={result.publicId} page={result.page} />
  if (result?.kind === 'page') return <MiniPage publicId={result.publicId} page={result.page} />
  if (result?.kind === 'wifi') return <WifiView ssid={result.ssid} password={result.password} publicId={publicId} />
  // Tarjeta sin activar: pantalla llamativa con el botón (o, si es un vendedor, su activación en el mismo lugar).
  if (result?.kind === 'inactive' && result.card.status !== 'Desactivada' && result.card.status !== 'Pausada')
    return <ReadyToActivate publicId={result.card.publicId} action={seller ? <VendorActivate publicId={result.card.publicId} /> : undefined} />

  const view = !result || result.kind === 'redirect'
    ? { icon: 'progress_activity', title: 'Abriendo…', text: 'Te estamos llevando a tu destino.', spin: true }
    : result.kind === 'notfound'
      ? { icon: 'search_off', title: 'No encontramos esta tarjeta', text: 'Revisa el enlace o escanea de nuevo.', spin: false }
      : result.kind === 'blocked'
        ? { icon: 'gpp_maybe', title: 'Esta ClipCard está en revisión', text: 'Por ahora no está disponible. Intenta más tarde.', spin: false }
      : { ...(result.card.status === 'Desactivada' ? INACTIVE.Desactivada : result.card.status === 'Pausada' ? (result.card.hasOwner === false ? INACTIVE.Prueba : INACTIVE.Pausada) : INACTIVE.other), spin: false }

  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-primary-soft to-white px-5">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <Logo />
        <div className="flex w-full flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-xl shadow-primary/10 ring-1 ring-line">
          <div className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <Icon name={view.icon} size={32} className={view.spin ? 'animate-spin' : ''} />
          </div>
          <div><h1 className="text-xl font-bold">{view.title}</h1><p className="mt-1 text-sm text-muted">{view.text}</p></div>
          {result?.kind === 'redirect' && <a href={result.url} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">Abrir ahora</a>}
          {result?.kind === 'inactive' && result.card.status === 'Pausada' && (
            <Link to={result.card.hasOwner === false ? `/app/activar/${result.card.publicId}` : '/app'} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">
              {result.card.hasOwner === false ? 'Registrar mi ClipCard' : 'Soy el dueño: entrar a mi cuenta'}
            </Link>
          )}
          {result?.kind === 'inactive' && seller && result.card.status !== 'Desactivada' && result.card.status !== 'Pausada' && <VendorActivate publicId={result.card.publicId} />}
          {result?.kind === 'inactive' && !seller && result.card.status !== 'Desactivada' && result.card.status !== 'Pausada' && <Link to={`/activar?serie=${result.card.publicId}`} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">Activar mi ClipCard</Link>}
        </div>
        <p className="text-xs text-muted">ClipCard · sin apps, solo acerca tu celular</p>
      </div>
    </div>
  )
}
