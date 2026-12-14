import { useState } from 'react'
import { Button, Icon } from '../ui'
import type { PlanName } from '../../api/types'

export type AccessInfo = {
  customer: { name: string; email: string; phone: string; tempPassword: string | null; existing: boolean; pending?: boolean } | null
  card: { id: string; publicId: string; plan: PlanName | null; activationCode: string | null; status?: string; name?: string | null; business?: string | null; hasPage?: boolean }
  loginUrl: string
  plates?: { publicId: string; ssid: string | null; qr: string | null }[]
}

const PANEL_URL = (import.meta.env.VITE_PANEL_URL as string | undefined) || 'https://app.example.com'

/** Mensaje sencillo para que el dueño cree su cuenta y agregue su tarjeta escribiendo su ID y su clave (mismo texto en admin y vendedor). */
export function loginMessage(publicId: string, code: string | null): string {
  // Enlace a "Crear cuenta", sin datos: el dueño escribe el ID y la clave él mismo. Siempre al panel en producción.
  const link = `${PANEL_URL}/crear-cuenta`
  return `¡Hola! Tu ClipCard ya está lista y funcionando.\n\nPara verla y administrarla desde tu celular, sigue estos pasos:\n\n1. Crea tu cuenta aquí: ${link}\n2. Al terminar te pedirá los datos de tu tarjeta. Escribe estos:\n\n   ID: ${publicId}\n   Clave: ${code ?? ''}\n\n¿Ya tienes cuenta? Inicia sesión, toca "Programar ClipCard" y escribe el mismo ID y clave.\n\nGuarda este mensaje: el ID y la clave son tuyos y te sirven para agregar tu tarjeta.\n\n¿Dudas? Responde este mensaje y te ayudamos.`
}

/** Mensaje para el cliente: sin dueño, el ID y la clave; con dueño (tarjetas de antes), su correo y cómo entrar. */
function accessMessage({ customer: cust, card }: AccessInfo): string {
  if (!cust) return loginMessage(card.publicId, card.activationCode)
  return ownerMessage(cust.name, cust.email, cust.tempPassword)
}

/** Mensaje para un cliente que ya tiene cuenta: cómo entrar con su correo (y su contraseña temporal, si la hay). */
export function ownerMessage(name: string, email: string, tempPassword?: string | null): string {
  const login = `${PANEL_URL}/login`
  const hi = `¡Hola ${name.split(' ')[0]}! Tu ClipCard ya funciona y está en tu cuenta.`
  if (tempPassword) return `${hi}\n\nPara verla en tu celular:\n\n1. Entra aquí: ${login}\n2. Escribe tu correo: ${email}\n3. Escribe esta contraseña: ${tempPassword}\n\nAl entrar te pedirá crear tu propia contraseña.`
  return `${hi}\n\nPara verla en tu celular:\n\n1. Entra aquí: ${login}\n2. Escribe tu correo: ${email}\n3. Escribe tu contraseña.\n\nSi no la recuerdas, toca "¿Olvidaste tu contraseña?" y te mandamos una nueva.\n\n¿Dudas? Responde este mensaje y te ayudamos.`
}

/** Recuadro con el acceso del cliente y los botones para copiarlo o mandarlo por WhatsApp. */
export function CustomerAccess({ info, onReset, resetting }: { info: AccessInfo; onReset?: () => void; resetting?: boolean }) {
  const [copied, setCopied] = useState(false)
  const cust = info.customer
  // Cliente que aún no entra y del que no tenemos la contraseña a la vista: hay que generar una nueva antes de enviar.
  const needsNew = !!cust && !cust.tempPassword && !cust.existing
  const text = accessMessage(info)
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* sin portapapeles */ } }
  const wa = cust?.phone ? `https://wa.me/${cust.phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`
  return (
    <div className="flex w-full flex-col gap-3">
      {(info.card.business || info.card.status) && (
        <div className="w-full rounded-2xl bg-surface p-4 text-left text-[14px]">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Datos de la tarjeta</p>
          <p className="mt-1"><span className="text-muted">ID:</span> <b className="font-mono tracking-wider">{info.card.publicId}</b> <span className="text-muted">· {info.card.id}</span></p>
          {info.card.business && <p><span className="text-muted">Negocio:</span> <b>{info.card.business}</b></p>}
          {info.card.status && <p><span className="text-muted">Estado:</span> <b>{info.card.status}</b>{info.card.plan ? <span className="text-muted"> · Clip{info.card.plan}</span> : null}</p>}
        </div>
      )}
      <div className="w-full rounded-2xl bg-surface p-4 text-left text-[14px]">
        {cust ? (
          <>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Acceso del cliente</p>
            <p className="mt-1"><span className="text-muted">Nombre:</span> <b>{cust.name}</b></p>
            <p><span className="text-muted">Correo:</span> <b className="break-all">{cust.email}</b></p>
            {cust.tempPassword
              ? <p><span className="text-muted">Contraseña temporal:</span> <b className="font-mono">{cust.tempPassword}</b></p>
              : cust.existing
                ? <p className="mt-1 text-[13px] text-muted">Ya creó su propia contraseña: que entre con ella o use "Olvidé mi contraseña".</p>
                : <p className="mt-1 text-[13px] text-muted">Aún no entra. Por seguridad la contraseña temporal no se guarda: genera una nueva para enviársela.</p>}
          </>
        ) : (
          <>
            <p className="text-[15px] font-semibold">Datos para entrar</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white p-2"><p className="text-[12px] text-muted">ID</p><b className="font-mono text-[20px] tracking-wider">{info.card.publicId}</b></div>
              <div className="rounded-xl bg-white p-2"><p className="text-[12px] text-muted">Clave</p><b className="break-all font-mono text-[16px] tracking-wide">{info.card.activationCode}</b></div>
            </div>
            <p className="mt-2 text-[13px] text-muted">Mándale este mensaje al dueño. Él crea su cuenta y escribe este ID y esta clave para agregar su tarjeta.</p>
          </>
        )}
      </div>
      {needsNew && onReset
        ? <Button full size="lg" icon="key" loading={resetting} onClick={onReset}>Generar contraseña nueva</Button>
        : (
          <div className="flex w-full flex-col gap-2">
            <Button full size="lg" icon={copied ? 'check' : 'content_copy'} onClick={copy}>{copied ? '¡Copiado!' : 'Copiar datos de inicio de sesión'}</Button>
            <a href={wa} target="_blank" rel="noreferrer" className="ui-btn flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-[15px] font-semibold text-white"><Icon name="chat" size={20} />Enviar por WhatsApp</a>
          </div>
        )}
    </div>
  )
}
