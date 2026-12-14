import { useState } from 'react'
import type React from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, BarChart, Button, ConfirmDialog, ErrorState, Icon, Loading, Modal, PageHeader, useToast } from '../../components/ui'
import { PlatePreview } from '../../components/scan/PlatePreview'
import { useAsync } from '../../hooks/useAsync'
import { CountUp } from '../../components/ui/CountUp'
import { myCard, setMyCardActive } from '../../api/app'
import { DESTS } from './destinations'

export default function MyCardDetail() {
  const { publicId = '' } = useParams()
  const toast = useToast()
  const { data: c, error, loading, reload } = useAsync(() => myCard(publicId), [publicId])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [plate, setPlate] = useState(false)
  if (loading && !c) return <Loading />
  if (error || !c) return <ErrorState text={error ?? undefined} onRetry={reload} />

  const d = DESTS.find(x => x.key === c.destination)
  const paused = c.status === 'Desactivada'
  const days = c.daily.map((_, i) => { const t = new Date(); t.setDate(t.getDate() - (c.daily.length - 1 - i)); return String(t.getDate()) })
  const toggle = async () => {
    setBusy(true)
    try { await setMyCardActive(c.publicId, paused); toast(paused ? 'ClipCard reanudada' : 'ClipCard pausada'); reload() }
    catch (e) { toast((e as Error).message) }
    finally { setBusy(false); setConfirm(false) }
  }

  return (
    <>
      <PageHeader back={{ to: '/app/tarjetas', label: 'Mis tarjetas' }}
        title={<span className="flex flex-wrap items-center gap-3">{c.name ?? 'Sin nombre'}<Badge>{paused ? 'Pausada' : c.status}</Badge></span>}
        subtitle={`Serie ${c.publicId}${c.activatedAt ? ` · activa desde ${c.activatedAt}` : ''}`} />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3">
          {([['Hoy', c.interactions.today], ['Este mes', c.interactions.month], ['Total', c.interactions.total]] as const).map(([l, v]) => (
            <div key={l} className="anim-fade-up rounded-[22px] bg-white p-4 text-center"><p className="text-[28px] font-semibold tabular-nums tracking-tight"><CountUp value={v} /></p><p className="text-[13px] text-muted">{l}</p></div>
          ))}
        </div>
        <div className="anim-fade-up rounded-[22px] bg-white p-5" style={{ '--d': '0.1s' } as React.CSSProperties}>
          <h3 className="mb-4 text-[17px] font-semibold">Escaneos por día · últimos 14 días</h3>
          <BarChart data={c.daily} labels={days} />
        </div>
        <div className="anim-fade-up rounded-[22px] bg-white p-5" style={{ '--d': '0.2s' } as React.CSSProperties}>
          <h3 className="mb-3 text-[17px] font-semibold">A dónde lleva</h3>
          <div className="flex items-center gap-3">
            <span className={`grid size-11 shrink-0 place-items-center rounded-full ${d?.tone ?? 'bg-surface text-muted'}`}><Icon name={d?.icon ?? 'link'} size={22} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{c.product === 'Placa' && c.wifiSsid ? `Red ${c.wifiSsid}` : c.business || c.destination}</p>
              {c.destinationUrl && <a href={c.destinationUrl} target="_blank" rel="noreferrer" className="block truncate text-[13px] text-primary">{c.destinationUrl}</a>}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {c.product === 'Placa'
              ? <>
                  <Link to={`/app/programar?serie=${c.publicId}`}><Button variant="secondary" icon="wifi">Cambiar red Wi‑Fi</Button></Link>
                  {c.plateQr && <Button variant="secondary" icon="qr_code_2" onClick={() => setPlate(true)}>Ver mi placa</Button>}
                </>
              : <Link to={`/app/programar?serie=${c.publicId}`}><Button variant="secondary" icon={c.destination === 'WiFi' ? 'wifi' : 'swap_horiz'}>{c.destination === 'WiFi' ? 'Cambiar red Wi‑Fi' : 'Cambiar destino'}</Button></Link>}
            <Button variant="secondary" icon={paused ? 'play_arrow' : 'pause'} onClick={() => setConfirm(true)}>{paused ? 'Reanudar' : 'Pausar'}</Button>
          </div>
        </div>
      </div>
      <Modal open={plate} onClose={() => setPlate(false)} title="Tu placa WiFi" width={420}>
        <div className="flex flex-col gap-4">
          {c.plateQr && <PlatePreview id={c.publicId} qr={c.plateQr} />}
          <p className="text-center text-[13px] text-muted">Mide 5 × 6 cm. Tus clientes la escanean con la cámara y se conectan a <b className="text-ink">{c.wifiSsid}</b>. Si cambias de red o de contraseña, solo actualízala aquí; la placa sigue igual.</p>
        </div>
      </Modal>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} loading={busy} icon={paused ? 'play_arrow' : 'pause'} danger={!paused}
        title={paused ? '¿Reanudar esta ClipCard?' : '¿Pausar esta ClipCard?'}
        text={paused ? 'Volverá a llevar a tus clientes a su destino.' : 'Mientras esté pausada, quien la toque verá un aviso en vez de tu destino.'}
        confirmLabel={paused ? 'Reanudar' : 'Pausar'} onConfirm={toggle} />
    </>
  )
}
