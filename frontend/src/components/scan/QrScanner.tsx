import { useEffect, useRef, useState, type FormEvent } from 'react'
import jsQR from 'jsqr'
import { Button, Icon, Input } from '../ui'
import { cardIdFrom } from './cardId'

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> }
const detectorCtor = () => (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector

/** Lector del navegador solo si de verdad lee QR (en algunos Android existe pero sin QR); si no, jsQR. */
async function nativeDetector(): Promise<Detector | null> {
  const Ctor = detectorCtor()
  if (!Ctor) return null
  try {
    const formats = await Ctor.getSupportedFormats?.()
    if (formats && !formats.includes('qr_code')) return null
    return new Ctor({ formats: ['qr_code'] })
  } catch { return null }
}

/**
 * Lee el QR impreso de una tarjeta con la cámara y devuelve su ID. Usa el lector del navegador (Chrome de Android)
 * y, donde no existe (iPhone/Safari), un lector en JavaScript. Si no hay cámara o se niega el permiso, se escribe el ID impreso.
 */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const DENIED = IOS
  ? 'La cámara está bloqueada. En iPhone: Ajustes › Safari › Cámara › Permitir (o "aA" en la barra › Configuración del sitio). También puedes escribir el ID.'
  : 'La cámara está bloqueada. Toca el candado junto a la dirección › Permisos › Cámara › Permitir. También puedes escribir el ID.'

export function QrScanner({ onId, hint = 'Apunta la cámara al QR impreso de la tarjeta', parse = cardIdFrom, placeholder = 'TC-0042', label = 'ID impreso en la tarjeta', typeLabel = 'O escribe el ID impreso', badInput = 'Escribe el ID como viene impreso (TC-0042 o el código de 6 letras).' }: { onId: (id: string) => void; hint?: string; parse?: (text: string) => string | null; placeholder?: string; label?: string; typeLabel?: string; badInput?: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'live' | 'manual'>(() => (navigator.mediaDevices ? 'starting' : 'manual'))
  const [typed, setTyped] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const last = useRef('')
  const [attempt, setAttempt] = useState(0)
  const retry = () => { setErr(null); setState('starting'); setAttempt(a => a + 1) }

  useEffect(() => {
    if (state === 'manual') return
    let detector: Detector | null = null
    const canvas = document.createElement('canvas')
    // Sin lector del navegador: se dibuja el cuadro de video (reducido) y se lee con jsQR.
    const read = async (v: HTMLVideoElement): Promise<string[]> => {
      if (detector) {
        try { return (await detector.detect(v)).map(c => c.rawValue) } catch { detector = null } // falla: seguir con jsQR
      }
      const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / (v.videoWidth || 1))
      if (!w || !h) return []
      canvas.width = w; canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return []
      ctx.drawImage(v, 0, 0, w, h)
      const q = jsQR(ctx.getImageData(0, 0, w, h).data, w, h)
      return q ? [q.data] : []
    }
    let stream: MediaStream | null = null
    let timer = 0
    let alive = true
    // Cámara trasera en iPhone y Android; si no hay, cualquier cámara.
    const open = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .catch(e => ((e as DOMException)?.name === 'OverconstrainedError' ? navigator.mediaDevices.getUserMedia({ video: true }) : Promise.reject(e)))
    Promise.all([open(), nativeDetector()]).then(async ([s, d]) => {
      detector = d
      if (!alive) { s.getTracks().forEach(t => t.stop()); return }
      stream = s
      const v = video.current!
      // iPhone (Safari) solo reproduce en la página si el video es inline, mudo y con autoplay.
      v.setAttribute('playsinline', ''); v.muted = true
      v.srcObject = s
      await v.play().catch(() => {})
      setState('live')
      const tick = async () => {
        if (!alive) return
        try {
          const codes = v.readyState >= 2 ? await read(v) : []
          const id = codes.map(parse).find(Boolean)
          if (id && id !== last.current) { last.current = id; navigator.vibrate?.(50); onId(id) }
        } catch { /* cuadro sin QR */ }
        timer = window.setTimeout(tick, 250)
      }
      void tick()
    }).catch(e => { setErr((e as DOMException)?.name === 'NotAllowedError' ? DENIED : 'No pudimos abrir la cámara. Escribe el ID impreso.'); setState('manual') })
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()) }
  }, [state === 'manual', attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = parse(typed)
    if (!id) { setErr(badInput); return }
    setErr(null); setTyped(''); onId(id)
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {state !== 'manual' && (
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-black">
          <video ref={video} playsInline muted autoPlay className="size-full object-cover" />
          <div className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,.35)]" />
          <p className="absolute inset-x-0 bottom-3 text-center text-[13px] font-semibold text-white drop-shadow">{state === 'starting' ? 'Abriendo cámara…' : hint}</p>
        </div>
      )}
      <form onSubmit={submit} className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label={state === 'manual' ? label : typeLabel} placeholder={placeholder} value={typed} autoCapitalize="characters" onChange={e => setTyped(e.target.value)} /></div>
        <Button type="submit" variant="secondary" icon="search" className="shrink-0">Buscar</Button>
      </form>
      {err && <p className="flex items-center gap-1.5 text-[13px] font-semibold text-amber-700"><Icon name="info" size={16} />{err}</p>}
      {state === 'manual' && navigator.mediaDevices && <Button variant="secondary" icon="photo_camera" onClick={retry}>Intentar con la cámara</Button>}
    </div>
  )
}
