import { useEffect, useState } from 'react'
import { Button, Card, ErrorState, Icon, Input, Loading, Sheet, useToast } from '../../components/ui'
import { QrScanner } from '../../components/scan/QrScanner'
import { loyaltyAct, myLoyalty, myPages, saveMyLoyalty, scanLoyalty } from '../../api/app'
import type { BusinessPage, LoyaltyMember, LoyaltyPanel } from '../../api/types'
import { AddCardFirst } from './AddCardFirst'
import { StampGrid } from '../../components/loyalty/StampGrid'
import { LEVEL_COLOR } from '../../components/loyalty/levels'
import { apiBlob } from '../../api/client'

/** Lo que dice el QR de la tarjeta del cliente (…/lealtad/ABC123DEF456) o el código que se escribe. */
const loyaltyTokenFrom = (text: string) => {
  const t = text.trim()
  const m = t.match(/\/lealtad\/([A-Za-z0-9]{12})(?:[/?#]|$)/)
  if (m) return m[1].toUpperCase()
  const bare = t.replace(/[\s-]/g, '')
  return /^[A-Za-z0-9]{12}$/.test(bare) ? bare.toUpperCase() : null
}

const since = (iso: string | null) => {
  if (!iso) return 'Sin visitas'
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  return d <= 0 ? 'Hoy' : d === 1 ? 'Ayer' : `Hace ${d} días`
}

// "Lealtad": el negocio configura su tarjeta de sellos, escanea la tarjeta digital del cliente y ve a sus miembros.
export default function LoyaltyPage() {
  const toast = useToast()
  const [pages, setPages] = useState<BusinessPage[] | null>(null)
  const [current, setCurrent] = useState<number | null>(null)
  const [data, setData] = useState<LoyaltyPanel | null>(null)
  const [error, setError] = useState(false)
  const [form, setForm] = useState({ on: false, goal: 8, reward: '', community: '' })
  const [saving, setSaving] = useState(false)
  const [scanning, setScanning] = useState(() => new URLSearchParams(window.location.search).get('escanear') === '1')
  const [member, setMember] = useState<LoyaltyMember | null>(null)
  const [acting, setActing] = useState(false)
  // Índice del sello recién puesto: la cuadrícula lo anima (cae como sello de goma con confeti).
  const [fresh, setFresh] = useState<number | null>(null)

  useEffect(() => { myPages().then(p => { setPages(p); setCurrent(c => c ?? p[0]?.id ?? null) }).catch(() => setError(true)) }, [])
  const load = (id: number) => myLoyalty(id).then(d => { setData(d); setForm({ on: d.settings.on, goal: d.settings.goal, reward: d.settings.reward ?? '', community: d.settings.community ?? '' }) }).catch(() => setError(true))
  useEffect(() => { if (current) void load(current) }, [current]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState onRetry={() => { setError(false); if (current) void load(current) }} />
  if (!pages) return <Loading />
  const page = pages.find(p => p.id === current)
  if (!page) return <AddCardFirst text="Primero agrega tu ClipCard para tener tu mini página; ahí tus clientes se unen a tu tarjeta de lealtad." />
  if (!data) return <Loading />

  const save = async () => {
    if (form.on && !form.reward.trim()) { toast('Escribe el premio que ganan tus clientes.'); return }
    setSaving(true)
    try {
      const s = await saveMyLoyalty(page.id, { on: form.on, goal: form.goal, reward: form.reward.trim() || null, community: form.community.trim() || null })
      setData(d => (d ? { ...d, settings: s } : d)); toast('Tarjeta de lealtad guardada ✓')
    } catch (e) { toast((e as Error).message) } finally { setSaving(false) }
  }
  // Escanear el QR o escribir el ID ya suma el sello. Si la tarjeta está completa se ofrece canjear; si ya selló hace poco, se avisa.
  const scanned = async (token: string) => {
    if (acting) return
    setActing(true)
    try {
      const m = await scanLoyalty(page.id, token)
      setScanning(false)
      if (m.complete || !m.canStamp) { setFresh(null); setMember(m); return }
      const s = await loyaltyAct(page.id, m.token, 'stamp')
      setFresh(s.stamps - 1); setMember(s); navigator.vibrate?.([30, 40, 60])
      void load(page.id)
    } catch (e) { toast((e as Error).message) } finally { setActing(false) }
  }
  const act = async (action: 'stamp' | 'redeem') => {
    if (!member) return
    setActing(true)
    try {
      const m = await loyaltyAct(page.id, member.token, action)
      setMember(m); setFresh(action === 'stamp' ? m.stamps - 1 : null); navigator.vibrate?.(40)
      if (action === 'redeem') toast(m.levelUp ? `¡Premio canjeado! ${m.name?.split(' ')[0] ?? 'Tu cliente'} subió a nivel ${m.levelUp} 🎉` : '¡Premio canjeado!')
      void load(page.id)
    } catch (e) { toast((e as Error).message) } finally { setActing(false) }
  }
  const live = data.settings.on && !!data.settings.reward
  // Descarga los contactos de los miembros (CSV) con la sesión actual.
  const exportCsv = async () => {
    try {
      const blob = await apiBlob(`/app/pages/${page.id}/loyalty/export`)
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `miembros-lealtad.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch (e) { toast((e as Error).message) }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight">Lealtad</h1>
        <p className="text-sm text-muted">Tus clientes juntan sellos con una tarjeta digital que se guarda en su WhatsApp. Tú escaneas su QR al cobrar.</p>
      </div>
      {pages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {pages.map(p => <button key={p.id} onClick={() => { if (p.id !== current) { setData(null); setCurrent(p.id) } }} className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${current === p.id ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-white text-muted'}`}>{p.name}</button>)}
        </div>
      )}

      {live && (
        <button onClick={() => setScanning(true)} className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-ink py-4 text-[16px] font-semibold text-white">
          <Icon name="qr_code_scanner" size={24} />Escanear tarjeta del cliente
        </button>
      )}

      {live && (
        <div className="grid grid-cols-3 gap-3">
          {[['Miembros', data.totals.members, 'group'], ['Sellos activos', data.totals.stamps, 'approval'], ['Premios dados', data.totals.rewards, 'redeem']].map(([l, v, i]) => (
            <div key={l} className="rounded-2xl border border-line bg-white p-3">
              <Icon name={i as string} size={20} className="text-muted" />
              <p className="mt-1 text-[22px] font-semibold leading-none">{v}</p>
              <p className="mt-1 text-[12px] text-muted">{l}</p>
            </div>
          ))}
        </div>
      )}

      <Card title="Tu tarjeta de sellos">
        <div className="flex flex-col gap-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span><b className="block text-[15px]">Activar en mi mini página</b><span className="text-[13px] text-muted">Aparece el botón "Tarjeta de lealtad" para que se unan.</span></span>
            <input type="checkbox" checked={form.on} onChange={e => setForm(f => ({ ...f, on: e.target.checked }))} className="size-5 accent-[var(--color-primary)]" />
          </label>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold">Sellos para ganar</p>
            <div className="flex flex-wrap gap-2">
              {[5, 6, 8, 10, 12].map(n => (
                <button key={n} type="button" onClick={() => setForm(f => ({ ...f, goal: n }))}
                  className={`min-w-12 cursor-pointer rounded-full border px-3.5 py-1.5 text-[14px] font-semibold ${form.goal === n ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{n}</button>
              ))}
            </div>
          </div>
          <Input label="Premio" placeholder="Ej. Un café gratis" maxLength={120} value={form.reward} onChange={e => setForm(f => ({ ...f, reward: e.target.value }))} />
          <p className="-mt-2 text-[13px] text-muted">Al unirse, cada cliente recibe 2 sellos de regalo. Al llenar tarjetas sube de nivel: 🥉 Bronce, 🥈 Plata (1 llena) y 🥇 Oro (3 llenas).</p>
          <div>
            <Input label="Link de tu Comunidad de WhatsApp (opcional)" placeholder="https://chat.whatsapp.com/…" maxLength={200} inputMode="url" value={form.community} onChange={e => setForm(f => ({ ...f, community: e.target.value }))} />
            <p className="mt-1 text-[12px] text-muted">En WhatsApp: tu Comunidad › Invitar por enlace › Copiar. A cada cliente que se une le sale el botón para entrar.</p>
          </div>
          <Button onClick={() => void save()} loading={saving} icon="save">Guardar</Button>
          {data.settings.publicId && live && (
            <a href={`/r/${data.settings.publicId}?src=prueba`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-primary">
              <Icon name="open_in_new" size={16} />Ver cómo lo ven tus clientes
            </a>
          )}
        </div>
      </Card>

      {live && (
        <Card title={`Miembros (${data.members.length})`}>
          {data.members.length === 0
            ? <p className="py-4 text-center text-[14px] text-muted">Aún no se une nadie. Invita a tus clientes a tocar tu ClipCard y unirse.</p>
            : (
              <ul className="-my-2 divide-y divide-line">
                {data.members.map(m => (
                  <li key={m.token}>
                    <button onClick={() => { setFresh(null); setMember(m) }} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left">
                      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-[15px] font-semibold">{(m.name ?? '?').slice(0, 1).toUpperCase()}</div>
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-[15px]">{m.name ?? 'Cliente'}</b>
                        <span className="text-[13px] text-muted">•••• {m.phone.slice(-4)} · {since(m.lastStampAt)}{m.rewards > 0 && ` · ${m.rewards} ${m.rewards === 1 ? 'premio' : 'premios'}`}</span>
                      </div>
                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: LEVEL_COLOR[m.level.key] }}>{m.level.name}</span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ${m.complete ? 'bg-[#e11900] text-white' : 'bg-surface'}`}>{m.complete ? '¡Premio!' : `${m.stamps}/${m.goal}`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          {data.members.length > 0 && (
            <button onClick={() => void exportCsv()} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 border-t border-line pt-3 text-[14px] font-semibold text-primary">
              <Icon name="download" size={18} />Descargar contactos (CSV)
            </button>
          )}
        </Card>
      )}

      <Sheet open={scanning} onClose={() => setScanning(false)} title="Escanear tarjeta">
        {scanning && <QrScanner onId={t => void scanned(t)} parse={loyaltyTokenFrom} hint="Apunta al QR de la tarjeta del cliente"
          label="ID del cliente" typeLabel="O escribe el ID del cliente" placeholder="ABCD12345678" badInput="El ID tiene 12 letras y números; viene debajo del QR de su tarjeta." />}
      </Sheet>

      <Sheet open={!!member} onClose={() => { setMember(null); setFresh(null) }} title={fresh !== null ? undefined : member?.name ?? 'Cliente'}>
        {member && (
          <div className="flex flex-col gap-4 pb-2">
            {fresh !== null ? (
              <div className="anim-pop flex flex-col items-center gap-1 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-[#ff6b4a]/12 text-[#ff6b4a]"><Icon name={member.complete ? 'celebration' : 'approval'} size={30} fill /></span>
                <b className="mt-1 text-[22px] leading-tight">{member.complete ? '¡Completó su tarjeta!' : '¡Sello agregado!'}</b>
                <p className="text-[14px] text-muted">{member.name ?? 'Cliente'} · •••• {member.phone.slice(-4)} · {member.level.name}</p>
              </div>
            ) : (
              <p className="text-[14px] text-muted">•••• {member.phone.slice(-4)} · Nivel {member.level.name} · Última visita: {since(member.lastStampAt).toLowerCase()}</p>
            )}
            <StampGrid stamps={member.stamps} goal={member.goal} fresh={fresh} size={18} accent={LEVEL_COLOR[member.level.key]} />
            <p className="text-center text-[15px]"><b>{member.stamps} de {member.goal}</b> sellos{member.complete ? '' : ` · le ${member.goal - member.stamps === 1 ? 'falta 1' : `faltan ${member.goal - member.stamps}`}`}</p>
            {member.extra > 0 && <p className="-mt-2 text-center text-[13px] text-muted">+{member.extra} {member.extra === 1 ? 'sello pasa' : 'sellos pasan'} a su siguiente tarjeta al canjear.</p>}
            {member.complete && <Button onClick={() => void act('redeem')} loading={acting} icon="redeem" full>Canjear: {data.settings.reward}</Button>}
            {!member.complete && fresh === null && !member.canStamp && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-center text-[13px] text-amber-900">Ya recibió su sello hace poco. Se puede sellar una vez cada 6 horas.</p>}
            {!member.complete && fresh === null && member.canStamp && <Button onClick={() => void act('stamp')} loading={acting} icon="approval" full>Sumar sello</Button>}
            <Button variant="secondary" icon="qr_code_scanner" full onClick={() => { setMember(null); setFresh(null); setScanning(true) }}>Escanear otro cliente</Button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
