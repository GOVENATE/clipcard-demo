import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ConfirmDialog, Icon, Modal, Switch, useToast } from '../ui'
import { fileUrl } from '../../api/client'
import type { MenuCategory, MenuData, MenuItem, MenuTag } from '../../api/types'
import { prepareImage } from '../page/prepareImage'
import { useLongPressSort } from './useLongPressSort'
import { MenuPromos, type MenuPromosApi } from './MenuPromos'
import { CATEGORY_ICONS, MAX_TAGS, TAGS, TAG_GROUPS, iconOf, isCustomTag, tagInfo, validCustomTag, TEMPLATES, emptyCategory, emptyItem, keyOf, money, suggestions } from './menuModel'

type Api = { load: () => Promise<MenuData>; save: (m: MenuData) => Promise<MenuData>; importMenu: (m: MenuData) => Promise<MenuData>; upload: (f: File) => Promise<string> }
type Confirm = { title: string; text: string; label: string; run: () => void }

const move = <T,>(arr: T[], from: number, to: number) => { if (to < 0 || to >= arr.length) return arr; const a = [...arr]; const [x] = a.splice(from, 1); a.splice(to, 0, x!); return a }
const card = 'rounded-2xl bg-white ring-1 ring-black/[.06] shadow-[0_1px_2px_rgba(0,0,0,.04)]'

/** Gestor del menú digital al estilo iOS: resumen, categorías en pastillas, lista agrupada y hojas para editar. */
export function MenuManager({ api, previewUrl, menuOn, onTurnOn, promos }: { api: Api; previewUrl?: string | null; menuOn?: boolean; onTurnOn?: () => void; promos?: MenuPromosApi }) {
  const toast = useToast()
  const [menu, setMenu] = useState<MenuData | null>(null)
  const [saved, setSaved] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ cat: string; item: MenuItem } | null>(null)
  const [catEdit, setCatEdit] = useState<MenuCategory | null>(null)
  const [busy, setBusy] = useState(false)
  const [actions, setActions] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [error, setError] = useState(false)

  const accept = (m: MenuData) => { setMenu(m); setSaved(JSON.stringify(m)); setActive(a => (a && m.categories.some(c => keyOf(c) === a) ? a : m.categories[0] ? keyOf(m.categories[0]) : null)) }
  useEffect(() => { api.load().then(accept).catch(() => setError(true)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = menu !== null && JSON.stringify(menu) !== saved
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  // Mantener presionado y arrastrar un platillo para cambiar su orden.
  const activeRef = useRef<string | null>(null)
  const sort = useLongPressSort((from, to) => setMenu(m => m && { categories: m.categories.map(c => (keyOf(c) === activeRef.current ? { ...c, items: move(c.items, from, to) } : c)) }))
  const tips = useMemo(() => (menu ? suggestions(menu) : []), [menu])

  if (error) return <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">No pudimos cargar tu menú. Recarga la página.</p>
  if (!menu) return <div className="grid h-60 place-items-center text-muted"><Icon name="progress_activity" className="animate-spin" /></div>

  const cats = menu.categories
  const current = cats.find(c => keyOf(c) === active) ?? cats[0]
  activeRef.current = current ? keyOf(current) : null
  const setCats = (categories: MenuCategory[]) => setMenu({ categories })
  const updateCat = (key: string, fn: (c: MenuCategory) => MenuCategory) => setCats(cats.map(c => (keyOf(c) === key ? fn(c) : c)))
  const items = cats.flatMap(c => c.items)
  const withPhoto = items.filter(i => i.image).length
  // Etiquetas propias que el negocio ya usa en otros platillos: se ofrecen para reutilizarlas.
  const customTags = [...new Set(items.flatMap(i => i.tags).filter(isCustomTag))].sort((a, b) => a.localeCompare(b, 'es'))

  const save = async () => {
    setBusy(true)
    try { accept(await api.save(menu)); toast('Menú guardado') } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  const discard = () => { accept(JSON.parse(saved) as MenuData) }
  const applyTemplate = async (m: MenuData) => {
    setBusy(true)
    try { accept(await api.importMenu(m)); toast('Listo: cambia nombres, precios y fotos') } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }
  const saveItem = (catKey: string, item: MenuItem) => {
    updateCat(catKey, c => {
      const exists = c.items.some(i => keyOf(i) === keyOf(item))
      return { ...c, items: exists ? c.items.map(i => (keyOf(i) === keyOf(item) ? item : i)) : [...c.items, item] }
    })
    setEditing(null)
  }
  const saveCat = (c: MenuCategory) => {
    const exists = cats.some(x => keyOf(x) === keyOf(c))
    setCats(exists ? cats.map(x => (keyOf(x) === keyOf(c) ? c : x)) : [...cats, c])
    setActive(keyOf(c)); setCatEdit(null)
  }
  const removeCat = (c: MenuCategory) => { setCats(cats.filter(x => x !== c)); setActive(null) }

  return (
    <div className={`flex flex-col gap-5 ${dirty ? 'pb-28' : 'pb-8'}`}>
      {!cats.length ? (
        <div className={`anim-fade-up ${card} p-6 sm:p-8`}>
          <span className="grid size-14 place-items-center rounded-[18px] bg-primary text-white shadow-[0_6px_16px_rgba(47,91,255,.3)]"><Icon name="restaurant_menu" size={28} /></span>
          <h2 className="mt-4 text-[24px] font-bold leading-tight tracking-[-0.01em]">Crea tu menú digital</h2>
          <p className="mt-1 text-[15px] text-muted">Elige una plantilla y luego cambia nombres, precios y fotos.</p>
          <TemplateGrid busy={busy} onPick={m => void applyTemplate(m)} />
          <button onClick={() => setCatEdit(emptyCategory('', 'restaurant'))} className="press mt-4 inline-flex h-11 cursor-pointer items-center gap-1 text-[15px] font-semibold text-primary">
            <Icon name="add" size={20} />Empezar desde cero
          </button>
          {menuOn === false && <HiddenNotice onTurnOn={onTurnOn} />}
        </div>
      ) : (
        <>
          {/* Resumen */}
          <section className={`${card} p-4`}>
            <div className="grid grid-cols-3 divide-x divide-line text-center">
              <Stat value={cats.length} label="Categorías" />
              <Stat value={items.length} label="Platillos" />
              <Stat value={`${withPhoto}/${items.length}`} label="Con foto" />
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface" title="Platillos con foto">
              <div className="h-full rounded-full bg-[#34C759] transition-all duration-500" style={{ width: `${items.length ? (withPhoto / items.length) * 100 : 0}%` }} />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className={`flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-semibold ${dirty ? 'text-[#FF9500]' : 'text-[#248A3D]'}`}>
                <Icon name={dirty ? 'edit' : 'check_circle'} size={16} fill={!dirty} />{dirty ? 'Sin guardar' : 'Todo guardado'}
              </span>
              {previewUrl && (
                <a href={previewUrl} target="_blank" rel="noreferrer" className="press flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-[13px] font-semibold text-primary">
                  <Icon name="visibility" size={18} />Ver como cliente
                </a>
              )}
            </div>
            {menuOn === false && <HiddenNotice onTurnOn={onTurnOn} />}
          </section>

          {/* Categorías */}
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
            {cats.map(c => {
              const on = keyOf(c) === keyOf(current!)
              return (
                <button key={keyOf(c)} onClick={() => setActive(keyOf(c))}
                  className={`press flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full pl-3 pr-3.5 text-[14px] font-semibold transition-colors ${on ? 'bg-ink text-white shadow-[0_4px_12px_rgba(0,0,0,.15)]' : 'bg-white text-ink ring-1 ring-black/[.06] hover:bg-surface'} ${c.visible === false ? 'opacity-50' : ''}`}>
                  <Icon name={iconOf(c.emoji)} size={18} />{c.name}
                  <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 ${on ? 'bg-white/20' : 'bg-surface text-muted'}`}>{c.items.length}</span>
                </button>
              )
            })}
            <button onClick={() => setCatEdit(emptyCategory('', 'restaurant'))} className="press flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed border-primary/40 bg-white px-3.5 text-[14px] font-semibold text-primary">
              <Icon name="add" size={18} />Categoría
            </button>
          </div>

          {current && (
            <section key={keyOf(current)} className="anim-fade-up">
              <div className="mb-2 flex items-center gap-2 px-1">
                <h2 className="mr-auto flex min-w-0 items-center gap-2 text-[22px] font-bold tracking-[-0.01em]">
                  <span className="truncate">{current.name}</span>
                  {current.visible === false && <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">Oculta</span>}
                </h2>
                <button onClick={() => setActions(true)} aria-label="Opciones de la categoría" className="press grid size-9 cursor-pointer place-items-center rounded-full bg-white text-ink ring-1 ring-black/[.06] hover:bg-surface">
                  <Icon name="more_horiz" size={20} />
                </button>
              </div>
              {current.items.length > 1 && <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] text-muted"><Icon name="drag_indicator" size={16} />Mantén presionado un platillo y arrástralo para cambiar el orden.</p>}

              <ul className={`${card} ${sort.dragging ? '' : 'overflow-hidden'}`}>
                {current.items.map((i, n) => (
                  <li key={keyOf(i)} {...sort.bind(n)} className="group relative flex touch-manipulation items-center">
                    <button onClick={() => { if (!sort.justDragged()) setEditing({ cat: keyOf(current), item: i }) }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-3 pr-3 text-left hover:bg-surface/70 active:bg-surface">
                      <span className={`grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl ${i.image ? '' : 'bg-surface text-subtle'} ${i.available ? '' : 'grayscale'}`}>
                        {i.image ? <img src={fileUrl(i.image)} alt="" draggable={false} className="size-full object-cover" /> : <Icon name="add_a_photo" size={22} />}
                      </span>
                      <span className={`min-w-0 flex-1 ${i.available ? '' : 'opacity-60'}`}>
                        <span className="flex items-baseline gap-2">
                          <b className="flex min-w-0 flex-1 items-center gap-1 text-[16px] font-semibold">
                            {i.featured && <Icon name="star" size={15} fill className="shrink-0 text-[#FF9500]" />}<span className="truncate">{i.name}</span>
                          </b>
                          <span className="shrink-0 text-[15px] font-semibold tabular-nums">{money(i.price) || <span className="font-normal text-muted">Sin precio</span>}</span>
                        </span>
                        {i.description && <span className="mt-0.5 line-clamp-1 text-[13px] text-muted">{i.description}</span>}
                        {(!i.available || i.tags.length > 0 || i.priceNote) && (
                          <span className="mt-1.5 flex flex-wrap gap-1">
                            {!i.available && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-danger">Agotado</span>}
                            {i.priceNote && <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">{i.priceNote}</span>}
                            {i.tags.map(t => <span key={t} className="flex items-center gap-0.5 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted"><Icon name={tagInfo(t).icon} size={12} />{tagInfo(t).label}</span>)}
                          </span>
                        )}
                      </span>
                      <Icon name="chevron_right" size={20} className="shrink-0 text-subtle" />
                    </button>
                    {/* Separador estilo iOS: empieza después de la foto. */}
                    <span className={`absolute bottom-0 right-0 h-px bg-line left-[80px] group-last:hidden ${sort.dragging ? 'opacity-0' : ''}`} />
                  </li>
                ))}
                {!current.items.length && (
                  <li className="px-6 py-8 text-center">
                    <Icon name={iconOf(current.emoji)} size={32} className="text-subtle" />
                    <p className="mt-2 text-[15px] font-semibold">Aún no hay platillos en {current.name}</p>
                    <p className="text-[13px] text-muted">Agrega el primero con su foto y precio.</p>
                  </li>
                )}
              </ul>
              {(
                <button onClick={() => setEditing({ cat: keyOf(current), item: emptyItem() })}
                  className={`press mt-3 flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 ${card} text-[15px] font-semibold text-primary hover:bg-primary-soft/40`}>
                  <Icon name="add_circle" size={22} fill />Agregar platillo
                </button>
              )}
            </section>
          )}

          {tips.length > 0 && (
            <section className="rounded-2xl bg-[#FFF8E6] p-4">
              <h3 className="flex items-center gap-2 text-[14px] font-bold text-[#8A5A00]"><Icon name="lightbulb" size={20} fill />Para vender más</h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-[#6B4A00]">{tips.map(t => <li key={t} className="flex gap-2"><span aria-hidden>•</span>{t}</li>)}</ul>
            </section>
          )}

          {/* Promociones: las mismas de la mini página. */}
          {promos && <MenuPromos api={promos} card={card} menuItems={items.filter(i => i.id).map(i => ({ id: i.id!, name: i.name }))} />}

        </>
      )}

      {/* Barra flotante para guardar: solo aparece cuando hay cambios. */}
      {dirty && (
        <div className="anim-fade-up fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-2 rounded-[22px] bg-ink/90 p-2 pl-4 text-white shadow-[0_12px_32px_rgba(0,0,0,.25)] backdrop-blur-xl lg:bottom-6">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">Sin guardar</span>
          <button onClick={discard} disabled={busy} className="press h-10 cursor-pointer rounded-full px-3.5 text-[14px] font-semibold text-white/80 hover:text-white">Descartar</button>
          <button onClick={() => void save()} disabled={busy} className="press h-10 cursor-pointer rounded-full bg-primary px-5 text-[14px] font-semibold text-white disabled:opacity-60">{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      )}

      {editing && <ItemEditor item={editing.item} knownTags={customTags} upload={api.upload} onClose={() => setEditing(null)} onSave={i => saveItem(editing.cat, i)}
        onDelete={() => setConfirm({ title: `¿Eliminar "${editing.item.name}"?`, text: 'Dejará de aparecer en tu menú cuando guardes.', label: 'Eliminar', run: () => { updateCat(editing.cat, c => ({ ...c, items: c.items.filter(i => keyOf(i) !== keyOf(editing.item)) })); setEditing(null) } })} />}
      {catEdit && <CategoryEditor value={catEdit} onClose={() => setCatEdit(null)} onSave={saveCat} />}

      {current && (
        <ActionSheet open={actions} onClose={() => setActions(false)} title={current.name} actions={[
          { icon: 'edit', label: 'Editar nombre e ícono', run: () => setCatEdit(current) },
          { icon: current.visible === false ? 'visibility' : 'visibility_off', label: current.visible === false ? 'Mostrar a clientes' : 'Ocultar a clientes', run: () => updateCat(keyOf(current), c => ({ ...c, visible: c.visible === false })) },
          ...(cats.indexOf(current) > 0 ? [{ icon: 'arrow_back', label: 'Mover a la izquierda', run: () => { const i = cats.indexOf(current); setCats(move(cats, i, i - 1)) } }] : []),
          ...(cats.indexOf(current) < cats.length - 1 ? [{ icon: 'arrow_forward', label: 'Mover a la derecha', run: () => { const i = cats.indexOf(current); setCats(move(cats, i, i + 1)) } }] : []),
          { icon: 'delete', label: 'Borrar categoría', danger: true, run: () => current.items.length
            ? setConfirm({ title: `¿Borrar "${current.name}"?`, text: `También se borran sus ${current.items.length} platillos cuando guardes.`, label: 'Borrar', run: () => removeCat(current) })
            : removeCat(current) },
        ]} />
      )}

      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} danger icon="delete" title={confirm?.title ?? ''} text={confirm?.text ?? ''} confirmLabel={confirm?.label ?? ''}
        onConfirm={() => { confirm?.run(); setConfirm(null) }} />
    </div>
  )
}

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return <div className="px-2"><b className="block text-[22px] font-bold tabular-nums leading-tight">{value}</b><span className="text-[12px] text-muted">{label}</span></div>
}

function HiddenNotice({ onTurnOn }: { onTurnOn?: () => void }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#FFF4E5] px-3.5 py-2.5 text-[13px] text-[#8A4B00]">
      <Icon name="visibility_off" size={20} /><span className="min-w-0 flex-1">Tu menú está oculto en tu mini página.</span>
      {onTurnOn && <button onClick={onTurnOn} className="press h-8 cursor-pointer rounded-full bg-white px-3 font-semibold text-ink">Mostrar</button>}
    </div>
  )
}

function TemplateGrid({ busy, onPick }: { busy: boolean; onPick: (m: MenuData) => void }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-2.5">
      {TEMPLATES.map(t => (
        <button key={t.id} disabled={busy} onClick={() => onPick(t.menu)} className="press flex cursor-pointer flex-col items-start gap-3 rounded-2xl bg-surface p-4 text-left hover:bg-line disabled:opacity-50">
          <span className="grid size-10 place-items-center rounded-xl bg-white text-ink shadow-sm"><Icon name={t.icon} size={22} /></span>
          <span><b className="block text-[15px]">{t.label}</b><span className="text-[12px] text-muted">{t.menu.categories.length} categorías</span></span>
        </button>
      ))}
    </div>
  )
}

/** Barra de hoja al estilo iOS: Cancelar · Título · acción. */
function SheetBar({ title, onCancel, action, onAction, disabled }: { title: string; onCancel: () => void; action?: string; onAction?: () => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center px-2 py-1.5 sm:py-2.5">
      <button onClick={onCancel} className="press h-11 cursor-pointer justify-self-start rounded-full px-3 text-[16px] text-primary">Cancelar</button>
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {action ? <button onClick={onAction} disabled={disabled} className="press h-11 cursor-pointer justify-self-end rounded-full px-3 text-[16px] font-semibold text-primary disabled:cursor-default disabled:text-subtle">{action}</button> : <span />}
    </div>
  )
}

/** Hoja de acciones al estilo iOS: opciones agrupadas y Cancelar aparte. */
function ActionSheet({ open, onClose, title, actions }: { open: boolean; onClose: () => void; title: string; actions: { icon: string; label: string; run: () => void; danger?: boolean }[] }) {
  return (
    <Modal open={open} onClose={onClose} width={420}>
      <div className="flex flex-col gap-2.5 pb-4">
        <p className="text-center text-[13px] font-semibold text-muted">{title}</p>
        <div className="overflow-hidden rounded-2xl bg-surface">
          {actions.map(a => (
            <button key={a.label} onClick={() => { onClose(); a.run() }}
              className={`flex h-14 w-full cursor-pointer items-center gap-3 border-b border-line px-4 text-left text-[16px] last:border-0 hover:bg-line/60 ${a.danger ? 'text-danger' : 'text-ink'}`}>
              <Icon name={a.icon} size={22} className={a.danger ? '' : 'text-primary'} />{a.label}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="h-14 cursor-pointer rounded-2xl bg-surface text-[16px] font-semibold text-primary hover:bg-line/60">Cancelar</button>
      </div>
    </Modal>
  )
}

/** Grupo de formulario estilo iOS: título chico arriba, campos en una tarjeta y nota abajo. */
function Group({ label, note, children }: { label?: string; note?: string; children: ReactNode }) {
  return (
    <div>
      {label && <p className="mb-1.5 px-4 text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</p>}
      <div className="overflow-hidden rounded-2xl bg-surface [&>*+*]:border-t [&>*+*]:border-line">{children}</div>
      {note && <p className="mt-1.5 px-4 text-[12px] text-muted">{note}</p>}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-h-12 items-center gap-3 px-4"><span className="w-[72px] shrink-0 text-[15px]">{label}</span>{children}</label>
}
const fieldInput = 'h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle'

function CategoryEditor({ value, onClose, onSave }: { value: MenuCategory; onClose: () => void; onSave: (c: MenuCategory) => void }) {
  const [c, setC] = useState(value)
  const ok = !!c.name.trim()
  return (
    <Modal open onClose={onClose} width={460} header={<SheetBar title={value.name ? 'Editar categoría' : 'Nueva categoría'} onCancel={onClose} action="Listo" disabled={!ok} onAction={() => onSave({ ...c, name: c.name.trim() })} />}>
      <div className="flex flex-col gap-5 pb-6">
        <Group>
          <Field label="Nombre"><input className={fieldInput} placeholder="Bebidas, Postres…" value={c.name} maxLength={60} autoFocus onChange={e => setC({ ...c, name: e.target.value })} /></Field>
        </Group>
        <Group label="Ícono">
          <div className="grid grid-cols-6 gap-2 p-3 sm:grid-cols-8">
            {CATEGORY_ICONS.map(e => (
              <button key={e} type="button" onClick={() => setC({ ...c, emoji: e })} aria-label={e}
                className={`press grid aspect-square cursor-pointer place-items-center rounded-xl transition-colors ${iconOf(c.emoji) === e ? 'bg-primary text-white shadow-[0_4px_10px_rgba(47,91,255,.3)]' : 'bg-white text-ink hover:bg-line'}`}>
                <Icon name={e} size={22} />
              </button>
            ))}
          </div>
        </Group>
      </div>
    </Modal>
  )
}

function ItemEditor({ item, knownTags, upload, onClose, onSave, onDelete }: { item: MenuItem; knownTags: string[]; upload: (f: File) => Promise<string>; onClose: () => void; onSave: (i: MenuItem) => void; onDelete: () => void }) {
  const toast = useToast()
  const [i, setI] = useState(item)
  const [uploading, setUploading] = useState(false)
  const isNew = !item.name
  const pick = async (f?: File) => {
    if (!f) return
    setUploading(true)
    try { setI(x => ({ ...x, image: '' })); const url = await upload(await prepareImage(f, { square: false, size: 1200 })); setI(x => ({ ...x, image: url })) } catch (e) { toast((e as Error).message); setI(x => ({ ...x, image: item.image })) }
    setUploading(false)
  }
  const ok = !!i.name.trim() && !uploading
  const desc = i.description ?? ''
  return (
    <Modal open onClose={onClose} width={520} header={<SheetBar title={isNew ? 'Nuevo platillo' : 'Editar platillo'} onCancel={onClose} action={isNew ? 'Agregar' : 'Listo'} disabled={!ok} onAction={() => onSave({ ...i, name: i.name.trim() })} />}>
      <div className="flex flex-col gap-5 pb-6">
        <div>
          <label className="press relative flex aspect-[16/10] cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-surface">
            {i.image ? <img src={fileUrl(i.image)} alt="" className="absolute inset-0 size-full object-cover" /> : null}
            <span className={`relative flex flex-col items-center gap-1.5 text-[14px] font-semibold ${i.image ? 'rounded-full bg-black/55 px-4 py-2 text-white backdrop-blur' : 'text-primary'}`}>
              {!i.image && !uploading && <span className="grid size-14 place-items-center rounded-full bg-white shadow-sm"><Icon name="photo_camera" size={28} /></span>}
              <span className="flex items-center gap-1.5">{uploading && <Icon name="progress_activity" size={18} className="animate-spin" />}{uploading ? 'Subiendo…' : i.image ? 'Cambiar foto' : 'Tomar o subir foto'}</span>
            </span>
            <input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {i.image ? <button type="button" className="mt-2 px-1 text-[13px] font-semibold text-danger" onClick={() => setI({ ...i, image: null })}>Quitar foto</button>
            : <p className="mt-1.5 px-1 text-[12px] text-muted">Los platillos con foto se piden mucho más.</p>}
        </div>

        <Group label="Información">
          <Field label="Nombre"><input className={fieldInput} placeholder="Ej. Tacos al pastor" value={i.name} maxLength={100} onChange={e => setI({ ...i, name: e.target.value })} /></Field>
          <div className="px-4 py-3">
            <textarea className="min-h-20 w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-subtle" maxLength={400} placeholder="Descripción: ingredientes, tamaño, lo que lo hace especial…" value={desc} onChange={e => setI({ ...i, description: e.target.value || null })} />
            <p className="text-right text-[11px] text-subtle">{desc.length}/400</p>
          </div>
        </Group>

        <Group label="Precio" note="La nota aparece junto al precio, por ejemplo “Orden de 3” o “Medio litro”.">
          <Field label="Precio">
            <span className="text-[15px] text-muted">$</span>
            <input className={fieldInput} type="number" inputMode="decimal" min={0} step="0.5" placeholder="0" value={i.price ?? ''} onChange={e => setI({ ...i, price: e.target.value === '' ? null : Number(e.target.value) })} />
          </Field>
          <Field label="Nota"><input className={fieldInput} placeholder="Ej. Orden de 3" value={i.priceNote ?? ''} maxLength={60} onChange={e => setI({ ...i, priceNote: e.target.value || null })} /></Field>
        </Group>

        <Group label={`Etiquetas · ${i.tags.length}/${MAX_TAGS}`} note="Ayudan a tus clientes a elegir y aparecen junto al platillo.">
          <TagPicker value={i.tags} known={knownTags} onChange={tags => setI({ ...i, tags })} />
        </Group>

        <Group label="Visibilidad">
          <div className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#FF9500] text-white"><Icon name="star" size={18} fill /></span>
            <span className="min-w-0 flex-1"><b className="block text-[15px] font-normal">Destacado</b><span className="text-[12px] text-muted">Sale arriba, en Destacados</span></span>
            <Switch on={i.featured} onChange={v => setI({ ...i, featured: v })} label="Destacado" />
          </div>
          <div className="flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#34C759] text-white"><Icon name="check" size={18} /></span>
            <span className="min-w-0 flex-1"><b className="block text-[15px] font-normal">Disponible</b><span className="text-[12px] text-muted">{i.available ? 'Tus clientes lo pueden pedir' : 'Aparece como Agotado'}</span></span>
            <Switch on={i.available} onChange={v => setI({ ...i, available: v })} label="Disponible" />
          </div>
        </Group>

        {!isNew && (
          <Group>
            <button type="button" onClick={onDelete} className="flex h-12 w-full cursor-pointer items-center justify-center gap-1.5 text-[15px] font-semibold text-danger hover:bg-red-50">
              <Icon name="delete" size={20} />Eliminar platillo
            </button>
          </Group>
        )}
        <p className="text-center text-[12px] text-muted">Los cambios se publican al tocar Guardar.</p>
      </div>
    </Modal>
  )
}

const TAGS_BY_LABEL = Object.fromEntries(Object.entries(TAGS).map(([k, v]) => [v.label.toLowerCase(), k]))

/** Etiquetas: predefinidas por grupo, las propias del negocio y un botón para crear nuevas. */
function TagPicker({ value, known, onChange }: { value: MenuTag[]; known: string[]; onChange: (t: MenuTag[]) => void }) {
  const [creating, setCreating] = useState(false)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const full = value.length >= MAX_TAGS
  const toggle = (t: MenuTag) => onChange(value.includes(t) ? value.filter(x => x !== t) : full ? value : [...value, t])
  const own = [...new Set([...known, ...value.filter(isCustomTag)])]
  const add = () => {
    const t = text.trim().replace(/\s+/g, ' ')
    if (!t) return
    if (!validCustomTag(t)) { setErr('Usa solo letras, números y signos comunes (máx. 30).'); return }
    if (full) { setErr(`Máximo ${MAX_TAGS} etiquetas por platillo.`); return }
    // Si ya existe (predefinida o propia, sin importar mayúsculas), se usa esa.
    const lower = t.toLowerCase()
    const match = Object.entries(TAGS_BY_LABEL).find(([l]) => l === lower)?.[1] ?? own.find(o => o.toLowerCase() === lower) ?? t
    if (!value.includes(match)) onChange([...value, match])
    setText(''); setErr(''); setCreating(false)
  }
  const chip = (t: MenuTag) => {
    const on = value.includes(t)
    return (
      <button key={t} type="button" onClick={() => toggle(t)} aria-pressed={on} disabled={!on && full}
        className={`press flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-colors disabled:cursor-default disabled:opacity-40 ${on ? 'bg-primary text-white' : 'bg-white text-ink ring-1 ring-line'}`}>
        <Icon name={on ? 'check' : tagInfo(t).icon} size={16} />{tagInfo(t).label}
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-3 p-3">
      {TAG_GROUPS.map(g => (
        <div key={g.label}>
          <p className="mb-1.5 px-1 text-[12px] font-semibold text-muted">{g.label}</p>
          <div className="flex flex-wrap gap-1.5">{g.tags.map(chip)}</div>
        </div>
      ))}
      <div>
        <p className="mb-1.5 px-1 text-[12px] font-semibold text-muted">Tus etiquetas</p>
        <div className="flex flex-wrap gap-1.5">
          {own.map(chip)}
          {!creating && (
            <button type="button" onClick={() => setCreating(true)} disabled={full}
              className="press flex h-9 cursor-pointer items-center gap-1 rounded-full border border-dashed border-primary/50 px-3 text-[13px] font-semibold text-primary disabled:cursor-default disabled:opacity-40">
              <Icon name="add" size={16} />Crear etiqueta
            </button>
          )}
        </div>
        {creating && (
          <div className="mt-2 flex items-center gap-2">
            <input autoFocus value={text} maxLength={30} placeholder="Ej. Sin cebolla, Receta de la abuela"
              onChange={e => { setText(e.target.value); setErr('') }}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } if (e.key === 'Escape') setCreating(false) }}
              className="h-10 min-w-0 flex-1 rounded-full bg-white px-4 text-[14px] outline-none ring-1 ring-line focus:ring-2 focus:ring-primary/40" />
            <button type="button" onClick={add} disabled={!text.trim()} className="press h-10 cursor-pointer rounded-full bg-primary px-4 text-[14px] font-semibold text-white disabled:opacity-40">Agregar</button>
            <button type="button" onClick={() => { setCreating(false); setText(''); setErr('') }} aria-label="Cancelar" className="press grid size-10 cursor-pointer place-items-center rounded-full text-muted hover:bg-white"><Icon name="close" size={20} /></button>
          </div>
        )}
        {err && <p className="mt-1.5 px-1 text-[12px] font-semibold text-danger">{err}</p>}
        {!own.length && !creating && <p className="mt-1.5 px-1 text-[12px] text-muted">Crea las tuyas, por ejemplo “Sin cebolla” o “Receta de la abuela”. Luego las puedes usar en otros platillos.</p>}
      </div>
    </div>
  )
}
