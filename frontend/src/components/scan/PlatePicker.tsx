import { useEffect, useState } from 'react'
import { BrandIcon, Button, Input } from '../ui'
import { vendorAddPlate, vendorPlates, vendorSales, type PlateInput, type VendorSale } from '../../api/vendor'

export const emptyPlate: PlateInput = { publicId: '', ssid: '' }

// Placas que el vendedor tiene libres.
function useMyCards() {
  const [cards, setCards] = useState<VendorSale[]>([])
  useEffect(() => { vendorSales().then(s => setCards(s.cards)).catch(() => {}) }, [])
  return cards
}

/** Elegir una placa (de su lista o escribiendo el ID) y poner el WiFi. */
export function PlatePicker({ value, onChange, fixed }: { value: PlateInput; onChange: (v: PlateInput) => void; fixed?: string }) {
  const [free, setFree] = useState<string[]>([])
  useEffect(() => { vendorPlates().then(setFree).catch(() => {}) }, [])
  return (
    <div className="flex flex-col gap-3">
      {!fixed && <>
        {free.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {free.map(id => (
              <button key={id} type="button" onClick={() => onChange({ ...value, publicId: value.publicId === id ? '' : id })}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 font-mono text-[13px] font-semibold ${value.publicId === id ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>
                <BrandIcon brand="wifi" size={16} />{id}
              </button>
            ))}
          </div>
        )}
        <Input label="ID de la placa" placeholder="Ej. 29CK8J" value={value.publicId} maxLength={12} autoCapitalize="characters" autoCorrect="off"
          onChange={e => onChange({ ...value, publicId: e.target.value.toUpperCase().trim() })} />
      </>}
      {(fixed || value.publicId) && <>
        <Input label="Nombre de la red (WiFi)" value={value.ssid} maxLength={64} autoCapitalize="none" autoCorrect="off" onChange={e => onChange({ ...value, ssid: e.target.value })} />
        <Input label="Contraseña (vacía si no tiene)" value={value.password ?? ''} maxLength={63} autoCapitalize="none" autoCorrect="off" onChange={e => onChange({ ...value, password: e.target.value })} />
        <p className="text-[12px] text-muted">Revisa mayúsculas y símbolos. El negocio puede cambiar la red después desde su panel.</p>
      </>}
    </div>
  )
}

/** Ligar una placa a un negocio ya activado: desde el negocio (elige placa) o desde la placa (elige negocio). */
export function LinkPlate({ business, plate, onDone }: { business?: string; plate?: string; onDone: (r: { publicId: string; ssid: string; qr: string | null }) => void }) {
  const cards = useMyCards()
  const businesses = cards.filter(c => c.state === 'activada' && c.product !== 'Placa')
  const [biz, setBiz] = useState(business ?? '')
  const [value, setValue] = useState<PlateInput>({ ...emptyPlate, publicId: plate ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!biz) return setError('Elige el negocio.')
    if (!value.publicId) return setError('Elige la placa.')
    if (!value.ssid.trim()) return setError('Escribe el nombre de la red WiFi.')
    setBusy(true); setError(null)
    try { onDone(await vendorAddPlate(biz, { ...value, ssid: value.ssid.trim(), password: value.password || undefined })) } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  return (
    <div className="flex w-full flex-col gap-3 text-left">
      {!business && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold">Negocio</span>
          <select value={biz} onChange={e => setBiz(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-primary">
            <option value="">Elige uno de tus negocios</option>
            {businesses.map(c => <option key={c.publicId} value={c.publicId}>{c.business || c.name || c.publicId} · {c.publicId}</option>)}
          </select>
        </label>
      )}
      <PlatePicker value={value} onChange={setValue} fixed={plate} />
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">{error}</p>}
      <Button full icon="check" loading={busy} onClick={save}>Dejar la placa lista</Button>
    </div>
  )
}
