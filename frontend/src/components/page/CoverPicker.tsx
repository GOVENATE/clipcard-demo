import { useState } from 'react'
import { Icon, useToast } from '../ui'
import { fileUrl } from '../../api/client'
import { prepareImage } from './prepareImage'

/** Foto de portada: la imagen ancha arriba de la mini web (el local, la fachada, un platillo). Debajo va el logo en círculo. */
export function CoverPicker({ value, auto, onChange, upload }: { value: string | null; auto?: string | null; onChange: (url: string | null) => void; upload: (file: File) => Promise<string> }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try { onChange(await upload(await prepareImage(file, { square: false, size: 1400 }))) } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold">Foto de portada</span>
      <div className="relative h-28 w-full overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
        {value || auto ? <img src={fileUrl(value || auto!)} alt="" className="size-full object-cover" />
          : <span className="flex size-full flex-col items-center justify-center gap-1 px-4 text-center text-xs text-muted"><Icon name="panorama" size={26} />Opcional. Una foto de tu local o tus productos; va arriba de tu mini web.</span>}
        <span className="absolute bottom-2 right-2 flex gap-1.5 text-[13px] font-semibold">
          {value && !busy && <button type="button" onClick={() => onChange(null)} className="press min-h-9 cursor-pointer rounded-full bg-white/95 px-3 text-muted shadow">Quitar</button>}
          <label className="press flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-white/95 px-3 text-primary shadow">
            <Icon name={busy ? 'progress_activity' : 'upload'} size={16} className={busy ? 'animate-spin' : ''} />{busy ? 'Subiendo…' : value || auto ? 'Cambiar' : 'Subir'}
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </span>
        {!value && auto && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-muted shadow"><Icon name="location_on" size={13} />De Google Maps</span>}
      </div>
      {!value && auto && <span className="text-xs text-muted">La tomamos de su ficha de Google Maps. Sube otra si quieres cambiarla.</span>}
    </div>
  )
}
