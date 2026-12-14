import { useState } from 'react'
import { Icon, useToast } from '../ui'
import { prepareImage } from './prepareImage'
import { fileUrl } from '../../api/client'

/** Foto o logo del negocio: tiene prioridad sobre la foto de Google y las iniciales del mini sitio. */
export function PhotoPicker({ value, auto, onChange, upload }: { value: string | null; auto?: string | null; onChange: (url: string | null) => void; upload: (file: File) => Promise<string> }) {
  const shown = value || auto
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try { onChange(await upload(await prepareImage(file))) } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-muted ring-1 ring-line">
        {shown ? <img src={fileUrl(shown)} alt="" className="size-full object-contain" /> : <Icon name="storefront" size={26} />}
      </span>
      <div className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold">Foto o logo</span>
        <span className="block text-xs text-muted">{value ? 'Se muestra en su mini sitio.' : auto ? 'Lo encontramos en su sitio web o en Google Maps. Sube otro si quieres cambiarlo.' : 'Opcional. Sube el logo del negocio; se acomoda solo en el círculo.'}</span>
        <span className="mt-1 flex gap-3 text-[13px] font-semibold">
          <label className="flex cursor-pointer items-center gap-1 text-primary">
            <Icon name={busy ? 'progress_activity' : 'upload'} size={16} className={busy ? 'animate-spin' : ''} />{busy ? 'Subiendo…' : shown ? 'Cambiar' : 'Subir'}
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {value && <button type="button" onClick={() => onChange(null)} className="cursor-pointer text-muted">Quitar</button>}
        </span>
      </div>
    </div>
  )
}
