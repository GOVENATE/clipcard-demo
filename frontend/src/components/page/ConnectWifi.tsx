import { useEffect, useRef, useState } from 'react'
import { API_URL } from '../../api/client'
const IOS_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'

// Símbolos al estilo de SF Symbols (wifi, doc.on.doc, checkmark).
const WifiGlyph = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d="M12 17.4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Zm0-5c1.9 0 3.7.75 5 2.06a.9.9 0 0 1-1.27 1.27 5.27 5.27 0 0 0-7.46 0A.9.9 0 0 1 7 14.46a7.06 7.06 0 0 1 5-2.06Zm0-4.6c3.15 0 6.1 1.23 8.33 3.45a.9.9 0 0 1-1.27 1.27 9.98 9.98 0 0 0-14.12 0 .9.9 0 1 1-1.27-1.27A11.77 11.77 0 0 1 12 7.8Zm0-4.6c4.4 0 8.5 1.71 11.62 4.82a.9.9 0 0 1-1.27 1.27A14.6 14.6 0 0 0 12 5c-3.9 0-7.58 1.52-10.35 4.29A.9.9 0 0 1 .38 8.02 16.38 16.38 0 0 1 12 3.2Z" /></svg>
)
const CopyGlyph = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d="M9 2.5h8.5A3.5 3.5 0 0 1 21 6v9.5a3.5 3.5 0 0 1-3 3.46V19a3 3 0 0 1-3 3H6.5a3 3 0 0 1-3-3V9a3 3 0 0 1 2.04-2.84A3.5 3.5 0 0 1 9 2.5Zm-1.6 5.5H6.5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1H15a1 1 0 0 0 1-1H9a1.6 1.6 0 0 1-1.6-1.6V8Zm1.6-3.5a1.5 1.5 0 0 0-1.5 1.5v9.5A1.5 1.5 0 0 0 9 17h8.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H9Z" /></svg>
)
const CheckGlyph = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d="M9.6 17.6a1 1 0 0 1-.74-.32l-4.3-4.6a1 1 0 1 1 1.46-1.37l3.56 3.8 8.28-9.43a1 1 0 0 1 1.5 1.32l-9 10.26a1 1 0 0 1-.75.34Z" /></svg>
)

const ua = () => navigator.userAgent
const isIos = () => /iphone|ipad|ipod/i.test(ua()) || (/macintosh/i.test(ua()) && navigator.maxTouchPoints > 1)
const isAndroid = () => /android/i.test(ua())

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* navegadores viejos: con un campo temporal */ }
  const t = document.createElement('textarea')
  t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'
  document.body.appendChild(t); t.select()
  const ok = document.execCommand('copy'); t.remove()
  return ok
}

/**
 * WiFi claro, con dos botones:
 * - "Conectar WiFi": en iPhone baja el perfil de WiFi (iOS pide Permitir › Instalar y queda conectado, sin escribir nada);
 *   en Android copia la contraseña y abre los ajustes de WiFi para elegir la red y pegarla.
 * - "Copiar contraseña": siempre a la mano, por si lo anterior no funciona.
 * Abajo, los pasos numerados según el celular.
 */
export function ConnectWifi({ ssid, password, publicId, auto, onCopy, onConnect }: { ssid: string; password: string | null; publicId?: string; auto?: boolean; onCopy?: () => void; onConnect?: () => void }) {
  const [state, setState] = useState<'idle' | 'connecting' | 'copied'>('idle')
  const open = !password
  const android = isAndroid(), ios = isIos()
  const profile = publicId && ios ? `${API_URL}/public/r/${encodeURIComponent(publicId)}/wifi.mobileconfig` : null

  // Con `auto` (QR/NFC de una tarjeta WiFi) en iPhone el perfil se pide solo al abrir la página: el cliente solo toca "Permitir".
  // Una sola vez por visita (si vuelve atrás no se repite); el botón sigue ahí por si cancela. En Android hace falta un toque (copiar y abrir ajustes exigen gesto).
  const autoDone = useRef(false)
  useEffect(() => {
    if (!auto || !profile || autoDone.current) return
    autoDone.current = true
    try { if (sessionStorage.getItem(`wifi-auto-${publicId}`)) return; sessionStorage.setItem(`wifi-auto-${publicId}`, '1') } catch { /* sin storage: se intenta igual */ }
    const t = setTimeout(() => { setState('connecting'); location.href = profile }, 600)
    return () => clearTimeout(t)
  }, [auto, profile, publicId])

  const connect = async () => {
    onConnect?.()
    navigator.vibrate?.(30)
    setState('connecting')
    if (profile) { location.href = profile; return }
    if (password) await copyText(password)
    if (android) setTimeout(() => { location.href = 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end' }, 450)
  }
  const copy = async () => {
    if (!password) return
    if (await copyText(password)) { onCopy?.(); setState('copied'); navigator.vibrate?.(30) }
  }

  const steps = profile
    ? ['Toca el botón azul "Conectarme al WiFi".', 'Te aparece un aviso: toca "Permitir".', 'Abre la app Ajustes. Hasta arriba dice "Perfil descargado": tócalo.', 'Toca "Instalar" (arriba a la derecha) y escribe el código de tu celular si te lo pide.', '¡Listo! Ya estás conectado.']
    : ios
      ? ['Toca "Copiar contraseña".', 'Abre la app Ajustes y toca "Wi‑Fi".', `Toca la red "${ssid}".`, 'Mantén el dedo en el espacio de contraseña y toca "Pegar". Luego toca "Conectarse".']
      : open
        ? ['Toca el botón azul "Conectarme al WiFi".', `Toca la red "${ssid}".`, '¡Listo! No necesita contraseña.']
        : ['Toca el botón azul "Conectarme al WiFi". La contraseña ya queda copiada.', `Se abre la lista de redes: toca "${ssid}".`, 'Mantén el dedo en el espacio de contraseña y toca "Pegar".', 'Toca "Conectar". ¡Listo!']

  return (
    <div className="flex w-full flex-col items-center gap-5 text-center" style={{ fontFamily: IOS_FONT }}>
      <span className="relative grid size-[72px] place-items-center overflow-hidden rounded-[22.5%] bg-gradient-to-b from-[#5AC8FA] to-[#007AFF] shadow-[0_10px_24px_-10px_rgba(0,122,255,.55)]">
        <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
        <WifiGlyph className="relative size-[40px] fill-white" />
      </span>
      <h2 className="-mt-1 text-[24px] font-bold text-black">Conéctate al WiFi</h2>

      {/* Nombre y contraseña siempre a la vista, grandes, para leerlos y dictarlos sin confusión. */}
      <div className="w-full overflow-hidden rounded-[18px] border-2 border-[#007AFF]/20 bg-[#f2f2f7] text-left">
        <div className="px-4 py-3.5">
          <p className="text-[15px] font-semibold text-[#6b6b70]">Nombre de la red</p>
          <p className="mt-0.5 break-words text-[22px] font-bold leading-tight text-black">{ssid}</p>
        </div>
        <div className="border-t-2 border-white px-4 py-3.5">
          <p className="text-[15px] font-semibold text-[#6b6b70]">Contraseña</p>
          {open
            ? <p className="mt-0.5 text-[22px] font-bold text-black">No necesita contraseña</p>
            : <p className="mt-0.5 select-all break-all font-mono text-[24px] font-bold leading-tight tracking-wide text-black">{password}</p>}
        </div>
      </div>

      <div className="flex w-full flex-col gap-3">
        <button type="button" onClick={connect}
          className="flex min-h-[64px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[16px] bg-[#007AFF] px-4 text-[20px] font-bold text-white shadow-[0_8px_20px_-10px_rgba(0,122,255,.7)] active:scale-[0.98] active:opacity-80">
          <WifiGlyph className="size-[24px] fill-white" />{state === 'connecting' ? 'Abriendo…' : 'Conectarme al WiFi'}
        </button>
        {!open && (
          <button type="button" onClick={copy}
            className={`flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] px-4 text-[18px] font-semibold transition-colors active:scale-[0.98] ${state === 'copied' ? 'bg-[#34C759] text-white' : 'border-2 border-[#007AFF] bg-white text-[#007AFF]'}`}>
            {state === 'copied' ? <CheckGlyph className="size-[22px] fill-white" /> : <CopyGlyph className="size-[21px] fill-[#007AFF]" />}
            {state === 'copied' ? '¡Contraseña copiada!' : 'Copiar contraseña'}
          </button>
        )}
      </div>

      <div className={`w-full rounded-[18px] p-4 text-left transition-colors ${state === 'idle' ? 'bg-[#f2f2f7]' : 'bg-[#FFF8E1] ring-2 ring-[#FFB300]'}`}>
        <p className="mb-3 text-[18px] font-bold text-black">{state === 'idle' ? '¿Cómo me conecto?' : 'Ahora sigue estos pasos'}</p>
        <ol className="flex flex-col gap-3">
          {steps.map((t, i) => (
            <li key={i} className="flex items-start gap-3 text-[17px] leading-snug text-black">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#007AFF] text-[16px] font-bold text-white">{i + 1}</span><span className="pt-1">{t}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
