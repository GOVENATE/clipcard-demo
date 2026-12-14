import { useState } from 'react'
import { Icon, Input, Modal, Button, useToast } from '../ui'
import { fileUrl } from '../../api/client'
import type { Promo } from '../../api/types'
import { prepareImage } from './prepareImage'

export const MAX_PROMOS = 4
const empty = (): Promo => ({ title: '', text: null, until: null, image: null })

/**
 * Las 4 promociones del negocio en cuadrícula (como se ven en su mini web). Cada cuadro se abre para poner imagen,
 * título, descripción y vigencia. Los vacíos no se guardan y en la mini web dicen "Próximamente".
 * `upload` sube la imagen (panel del cliente, del admin o del vendedor); sin él solo se editan los textos.
 */
export function PromoSlotsEditor({ value, onChange, upload, menuItems }: { value: Promo[]; onChange: (v: Promo[]) => void; upload?: (file: File) => Promise<string>; menuItems?: { id: number; name: string }[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const slots = Array.from({ length: MAX_PROMOS }, (_, i) => value[i] ?? null)
  const save = (i: number, p: Promo) => {
    const next = Array.from({ length: MAX_PROMOS }, (_, n) => (n === i ? p : value[n] ?? empty()))
    onChange(next.filter(x => x.title.trim() || x.image))
  }
  const remove = (i: number) => onChange(value.filter((_, n) => n !== i))
  const extra = value.length > MAX_PROMOS ? value.length - MAX_PROMOS : 0

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">Hasta 4 promociones con imagen. En tu mini web se ven en una cuadrícula de 4; las que no llenes dicen “Próximamente”. Las vencidas dejan de mostrarse solas.</p>
      {extra > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Tenías {value.length} promociones; ahora el límite es 4. Al guardar se quedan las primeras 4.</p>}
      <div className="grid grid-cols-2 gap-2.5">
        {slots.map((p, i) => (
          <button key={i} type="button" onClick={() => setOpen(i)}
            className="press group relative flex aspect-square cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left">
            {p?.image ? <img src={fileUrl(p.image)} alt="" className="absolute inset-0 size-full object-cover" /> : null}
            {p ? (
              <span className={`relative mt-auto flex flex-col gap-0.5 p-2.5 ${p.image ? 'bg-gradient-to-t from-black/75 to-transparent pt-8 text-white' : ''}`}>
                <b className="line-clamp-2 text-[13px] leading-tight">{p.title || 'Sin título'}</b>
                {p.until && <span className={`text-[11px] ${p.image ? 'text-white/80' : 'text-muted'}`}>Hasta {p.until.split('-').reverse().join('/')}</span>}
              </span>
            ) : (
              <span className="m-auto flex flex-col items-center gap-1 text-[12px] font-semibold text-muted"><Icon name="add_photo_alternate" size={26} />Promoción {i + 1}</span>
            )}
          </button>
        ))}
      </div>
      {open !== null && (
        <PromoModal key={open} n={open + 1} value={slots[open]} upload={upload} menuItems={menuItems} onClose={() => setOpen(null)}
          onSave={p => { save(open, p); setOpen(null) }} onRemove={slots[open] ? () => { remove(open); setOpen(null) } : undefined} />
      )}
    </div>
  )
}

function PromoModal({ n, value, upload, menuItems, onClose, onSave, onRemove }: { n: number; value: Promo | null; upload?: (file: File) => Promise<string>; menuItems?: { id: number; name: string }[]; onClose: () => void; onSave: (p: Promo) => void; onRemove?: () => void }) {
  const toast = useToast()
  const [p, setP] = useState<Promo>(value ?? empty())
  const [busy, setBusy] = useState(false)
  const pick = async (file?: File) => {
    if (!file || !upload) return
    setBusy(true)
    try { setP(x => ({ ...x, image: null })); const url = await upload(await prepareImage(file, { square: false, size: 1000 })); setP(x => ({ ...x, image: url })) } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  const ok = p.title.trim().length > 0
  return (
    <Modal open onClose={onClose} title={`Promoción ${n}`} width={440}>
      <div className="flex flex-col gap-3.5 pb-2">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
          {p.image ? <img src={fileUrl(p.image)} alt="" className="size-full object-cover" />
            : <span className="grid size-full place-items-center text-muted"><Icon name="image" size={34} /></span>}
          {upload && (
            <label className="press absolute bottom-2.5 right-2.5 flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-[13px] font-semibold text-primary shadow">
              <Icon name={busy ? 'progress_activity' : 'upload'} size={18} className={busy ? 'animate-spin' : ''} />{busy ? 'Subiendo…' : p.image ? 'Cambiar imagen' : 'Subir imagen'}
              <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          )}
          {p.image && !busy && <button type="button" onClick={() => setP({ ...p, image: null })} className="absolute left-2.5 top-2.5 grid size-9 cursor-pointer place-items-center rounded-full bg-black/55 text-white" aria-label="Quitar imagen"><Icon name="close" size={18} /></button>}
        </div>
        <Input label="Título" placeholder="2x1 en café" value={p.title} maxLength={80} onChange={e => setP({ ...p, title: e.target.value })} />
        <div className="flex flex-col gap-1.5">
          <label className="text-[13px] font-semibold">Descripción (opcional)</label>
          <textarea value={p.text ?? ''} maxLength={300} rows={3} placeholder="Válido de lunes a jueves en todas las bebidas calientes." onChange={e => setP({ ...p, text: e.target.value || null })}
            className="resize-none rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-primary" />
        </div>
        <Input label="Vigente hasta (opcional)" type="date" value={p.until ?? ''} onChange={e => setP({ ...p, until: e.target.value || null })} />
        {!!menuItems?.length && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-semibold">Platillo del menú (opcional)</label>
            <select value={p.itemId ?? ''} onChange={e => setP({ ...p, itemId: e.target.value ? Number(e.target.value) : null })} className="h-12 rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-primary">
              <option value="">Ninguno</option>
              {menuItems.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <p className="text-[11px] text-muted">El platillo se marca con “Promo” en tu menú digital.</p>
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-between">
          {onRemove ? <Button variant="ghost" icon="delete" onClick={onRemove}>Quitar promoción</Button> : <span />}
          <Button disabled={!ok || busy} onClick={() => onSave({ ...p, title: p.title.trim(), text: p.text?.trim() || null })}>Listo</Button>
        </div>
      </div>
    </Modal>
  )
}
