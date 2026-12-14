import { BrandIcon, Icon, Input } from '../ui'
import type { WifiNetwork } from '../../api/types'
import { emptyWifi } from './wifiValue'

/** Lo que se manda con la tarjeta: una red guardada (`networkId`) o una nueva tecleada (ssid + password). */
export type WifiValue = { networkId: number | null; ssid: string; password: string }

/** Pone el WiFi de la tarjeta: elige una red ya guardada con un toque, o escribe una nueva (queda guardada para la próxima). */
export function WifiPicker({ networks, value, onChange }: { networks: WifiNetwork[]; value: WifiValue; onChange: (v: WifiValue) => void }) {
  const picked = networks.find(n => n.id === value.networkId)
  const typing = !picked && (networks.length === 0 || value.networkId === null)
  return (
    <div className="flex flex-col gap-3">
      {networks.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {networks.map(n => {
            const on = n.id === value.networkId
            return (
              <button key={n.id} type="button" aria-pressed={on} onClick={() => onChange({ networkId: n.id, ssid: n.ssid, password: n.password ?? '' })}
                className={`press flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl p-3 text-left ${on ? 'bg-primary-soft ring-2 ring-primary/40' : 'bg-surface'}`}>
                <BrandIcon brand="wifi" size={28} />
                <span className="min-w-0 flex-1"><b className="block truncate text-[15px]">{n.ssid}</b><span className="text-xs text-muted">{n.hasPassword ? 'Con contraseña' : 'Sin contraseña'}{n.cards ? ` · ${n.cards} tarjeta${n.cards === 1 ? '' : 's'}` : ''}</span></span>
                {on && <Icon name="check_circle" size={24} fill className="shrink-0 text-primary" />}
              </button>
            )
          })}
          <button type="button" aria-pressed={typing} onClick={() => onChange(emptyWifi)}
            className={`press flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl p-3 text-left ${typing ? 'bg-primary-soft ring-2 ring-primary/40' : 'bg-surface'}`}>
            <Icon name="add_circle" size={28} className="text-primary" />
            <b className="text-[15px]">Otra red</b>
          </button>
        </div>
      )}
      {typing && (
        <div className="anim-fade-up grid gap-3 sm:grid-cols-2">
          <Input label="Red WiFi" icon={<BrandIcon brand="wifi" size={22} className="-ml-0.5" />} placeholder="Negocio_WiFi" value={value.ssid} maxLength={64} autoCapitalize="none" autoCorrect="off" onChange={e => onChange({ ...value, networkId: null, ssid: e.target.value })} />
          <Input label="Contraseña (vacía si no tiene)" type="password" value={value.password} maxLength={63} onChange={e => onChange({ ...value, networkId: null, password: e.target.value })} />
        </div>
      )}
    </div>
  )
}
