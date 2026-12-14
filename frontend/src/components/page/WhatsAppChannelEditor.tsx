import { Input } from '../ui'
import type { WhatsAppChannel } from '../../api/types'

export const CHANNEL_DEFAULT = '¿Quieres recibir recompensas y promociones? Únete a nuestro canal de WhatsApp.'
export const isChannelUrl = (u: string) => /^https:\/\/(www\.)?(whatsapp\.com\/channel\/|chat\.whatsapp\.com\/)[A-Za-z0-9_-]+/.test(u.trim())

/** Canal de WhatsApp del negocio: WhatsApp no deja crearlo desde fuera, así que guiamos y pegan su enlace. */
export function WhatsAppChannelEditor({ value, onChange }: { value: WhatsAppChannel; onChange: (v: WhatsAppChannel) => void }) {
  const url = value.url ?? ''
  const bad = url.trim() !== '' && !isChannelUrl(url)
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5 rounded-xl bg-emerald-50 p-3 text-[13px] text-emerald-900">
        <li><b>1.</b> En WhatsApp abre <b>Novedades</b> y toca <b>+ → Crear canal</b>.</li>
        <li><b>2.</b> Ponle el nombre y logo de tu negocio.</li>
        <li><b>3.</b> En el canal toca <b>Compartir enlace → Copiar</b> y pégalo aquí.</li>
      </ol>
      <Input label="Enlace de tu canal" placeholder="https://whatsapp.com/channel/…" value={url}
        onChange={e => onChange({ ...value, url: e.target.value.trim() || null })} error={bad ? 'Pega el enlace que da WhatsApp (whatsapp.com/channel/…).' : undefined} />
      <label className="flex cursor-pointer items-center gap-3 text-[14px]">
        <input type="checkbox" className="size-5 accent-emerald-600" checked={value.afterSpin} onChange={e => onChange({ ...value, afterSpin: e.target.checked })} />
        Invitar a unirse después de girar la ruleta
      </label>
      <Input label="Texto de la invitación" placeholder={CHANNEL_DEFAULT} value={value.message ?? ''} maxLength={160}
        onChange={e => onChange({ ...value, message: e.target.value || null })} />
    </div>
  )
}
