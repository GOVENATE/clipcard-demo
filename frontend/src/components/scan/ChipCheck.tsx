import { useState } from 'react'
import { Icon } from '../ui'
import { nfcSupported, scanTag, writeUrl, PUBLIC_BASE, PUBLIC_PROTO } from '../../api/admin'
import { cardIdFrom } from './cardId'

type State = { kind: 'idle' } | { kind: 'reading' } | { kind: 'ok' } | { kind: 'wrong'; uid: string; other: string | null }
  | { kind: 'fixing' } | { kind: 'fixed'; moved: string | null } | { kind: 'error'; text: string }

/**
 * Prueba el NFC de una tarjeta y lo corrige si hace falta: se acerca el chip y se compara el ID grabado con el de la
 * tarjeta (el del QR impreso). Si es otro, "Corregir chip" le graba su enlace y el UID pasa a esta tarjeta.
 */
export function ChipCheck({ publicId, fix, title = 'Prueba el NFC' }: { publicId: string; fix: (uid: string) => Promise<{ moved: string | null }>; title?: string }) {
  const [s, setS] = useState<State>({ kind: 'idle' })
  const id = publicId.toUpperCase()

  const read = async () => {
    if (!nfcSupported()) { setS({ kind: 'error', text: 'Este celular no lee NFC desde aquí. Usa Chrome en Android.' }); return }
    setS({ kind: 'reading' })
    try {
      const t = await scanTag(30000)
      const other = t.url ? cardIdFrom(t.url) : null
      if (other === id) { setS({ kind: 'ok' }); navigator.vibrate?.(60); return }
      setS({ kind: 'wrong', uid: t.uid, other })
    } catch (e) {
      setS({ kind: 'error', text: (e as Error).message === 'timeout' ? 'No se acercó ninguna tarjeta. Intenta de nuevo.' : 'No se pudo leer. Mantén la tarjeta quieta en la parte de atrás del celular.' })
    }
  }
  const correct = async (uid: string) => {
    setS({ kind: 'fixing' })
    try {
      await writeUrl(`${PUBLIC_PROTO}://${PUBLIC_BASE}${id}?src=nfc`)
      const r = await fix(uid)
      setS({ kind: 'fixed', moved: r.moved }); navigator.vibrate?.([60, 40, 60])
    } catch (e) { setS({ kind: 'error', text: (e as Error).message || 'No se pudo grabar. Acerca la tarjeta de nuevo.' }) }
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-line bg-white p-4 text-left">
      <p className="flex items-center gap-2 text-[15px] font-semibold"><Icon name="nfc" size={20} className="text-primary" />{title}</p>
      {s.kind === 'idle' && <>
        <p className="text-[13px] text-muted">Acerca la tarjeta <b className="font-mono">{id}</b> a la parte de atrás del celular para revisar que su chip abra esta tarjeta.</p>
        <button type="button" onClick={read} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-white"><Icon name="contactless" size={20} />Acercar tarjeta</button>
      </>}
      {(s.kind === 'reading' || s.kind === 'fixing') && (
        <p className="flex items-center gap-2 rounded-xl bg-primary-soft px-3 py-3 text-[14px] font-semibold text-primary"><Icon name="progress_activity" size={18} className="animate-spin" />
          {s.kind === 'reading' ? 'Acerca la tarjeta y mantenla quieta…' : 'Grabando el chip… no retires la tarjeta.'}</p>
      )}
      {s.kind === 'ok' && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-3 text-[14px] font-semibold text-emerald-700"><Icon name="check_circle" size={20} fill />El chip funciona: abre esta tarjeta.</p>}
      {s.kind === 'wrong' && <>
        <p className="rounded-xl bg-amber-50 px-3 py-3 text-[14px] text-amber-900">
          <b className="block">{s.other ? `Este chip tiene grabada otra tarjeta (${s.other}).` : 'Este chip no tiene grabada esta tarjeta.'}</b>
          Por eso al acercarla no abre su mini web. Corrígelo: le grabamos su enlace correcto.
        </p>
        <button type="button" onClick={() => correct(s.uid)} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EA580C] text-[15px] font-semibold text-white"><Icon name="build" size={20} />Corregir chip (mantén la tarjeta cerca)</button>
      </>}
      {s.kind === 'fixed' && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-3 text-[14px] font-semibold text-emerald-700"><Icon name="check_circle" size={20} fill />
        Chip corregido. Ya abre esta tarjeta.{s.moved ? ` La tarjeta ${s.moved} quedó para grabarse de nuevo.` : ''}</p>}
      {s.kind === 'error' && <p className="rounded-xl bg-red-50 px-3 py-3 text-[13px] font-semibold text-danger">{s.text}</p>}
      {(s.kind === 'ok' || s.kind === 'fixed' || s.kind === 'error') && <button type="button" onClick={read} className="cursor-pointer self-start text-[13px] font-semibold text-primary">Probar otra vez</button>}
    </div>
  )
}
