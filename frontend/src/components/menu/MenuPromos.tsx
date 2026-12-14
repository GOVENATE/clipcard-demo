import { useState } from 'react'
import { Icon, Modal, Switch, useToast } from '../ui'
import { fileUrl } from '../../api/client'
import type { Promo } from '../../api/types'
import { PromoSlotsEditor, MAX_PROMOS } from '../page/PromoSlotsEditor'

export type MenuPromosApi = { value: Promo[]; on: boolean; save: (promos: Promo[]) => Promise<void>; toggle: (on: boolean) => Promise<void>; upload?: (f: File) => Promise<string> }

const today = () => new Date().toISOString().slice(0, 10)
const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })

/**
 * Promociones dentro del panel del Menú. Son las MISMAS de la mini página (se guardan en la página),
 * así que cambiar aquí cambia allá y al revés. Se guardan al momento, aparte del botón Guardar del menú.
 */
export function MenuPromos({ api, menuItems, card }: { api: MenuPromosApi; menuItems: { id: number; name: string }[]; card: string }) {
  const toast = useToast()
  const [editing, setEditing] = useState<Promo[] | null>(null)
  const [busy, setBusy] = useState(false)
  const list = api.value
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try { await fn(); toast(ok) } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }

  return (
    <section className={`${card} p-4`}>
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#FF2D55] text-white"><Icon name="sell" size={20} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] font-semibold">Promociones</h3>
          <p className="flex items-center gap-1 text-[12px] text-muted"><Icon name="link" size={14} />Las mismas de tu mini página</p>
        </div>
        <Switch on={api.on} disabled={busy} label="Mostrar promociones" onChange={v => void run(() => api.toggle(v), v ? 'Promociones visibles' : 'Promociones ocultas')} />
      </div>

      {list.length ? (
        <div className={`-mx-4 mt-3 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] ${api.on ? '' : 'opacity-50'}`}>
          {list.map((p, i) => {
            const expired = !!p.until && p.until < today()
            const dish = p.itemId ? menuItems.find(m => m.id === p.itemId) : null
            return (
              <button key={i} onClick={() => setEditing(list)} className="press relative flex h-28 w-44 shrink-0 cursor-pointer flex-col justify-end overflow-hidden rounded-2xl bg-surface p-3 text-left">
                {p.image && <img src={fileUrl(p.image)} alt="" className="absolute inset-0 size-full object-cover" />}
                {p.image && <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />}
                {expired && <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">Vencida</span>}
                <b className={`relative line-clamp-2 text-[14px] leading-tight ${p.image ? 'text-white' : ''}`}>{p.title}</b>
                <span className={`relative mt-0.5 line-clamp-1 text-[11px] ${p.image ? 'text-white/80' : 'text-muted'}`}>
                  {dish ? `En ${dish.name}` : p.until ? `Hasta el ${fmt(p.until)}` : 'Sin fecha de fin'}
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="mt-3 text-[13px] text-muted">Aún no tienes promociones. Agrega hasta {MAX_PROMOS}: aparecen arriba de tu menú y en tu mini página.</p>
      )}

      <button onClick={() => setEditing(list)} className="press mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-surface text-[15px] font-semibold text-primary hover:bg-line/60">
        <Icon name={list.length ? 'edit' : 'add_circle'} size={20} fill={!list.length} />{list.length ? 'Editar promociones' : 'Agregar promoción'}
      </button>
      {!api.on && list.length > 0 && <p className="mt-2 text-center text-[12px] text-muted">Están ocultas: tus clientes no las ven.</p>}

      {editing && (
        <Modal open onClose={() => setEditing(null)} width={520} header={
          <div className="grid grid-cols-[1fr_auto_1fr] items-center px-2 py-1.5 sm:py-2.5">
            <button onClick={() => setEditing(null)} className="press h-11 cursor-pointer justify-self-start rounded-full px-3 text-[16px] text-primary">Cancelar</button>
            <h2 className="text-[17px] font-semibold">Promociones</h2>
            <button disabled={busy} onClick={() => void run(async () => { await api.save(editing); setEditing(null) }, 'Promociones guardadas')}
              className="press h-11 cursor-pointer justify-self-end rounded-full px-3 text-[16px] font-semibold text-primary disabled:text-subtle">{busy ? 'Guardando…' : 'Guardar'}</button>
          </div>
        }>
          <div className="flex flex-col gap-3 pb-6">
            <p className="flex items-start gap-2 rounded-xl bg-primary-soft px-3 py-2.5 text-[13px] text-primary"><Icon name="link" size={18} className="mt-px shrink-0" />Se guardan también en tu mini página: es la misma lista.</p>
            <PromoSlotsEditor value={editing} onChange={setEditing} upload={api.upload} menuItems={menuItems} />
          </div>
        </Modal>
      )}
    </section>
  )
}
