import { useState } from 'react'
import { Icon } from '../components/ui'
import type { DemoInfo, DemoRole } from '../api/auth'

const ICONS: Record<DemoRole, string> = { cliente: 'storefront' }

/** Entrada de la demo en el login: entra directo como el negocio, sin correo ni contraseña. */
export function DemoRoles({ info, onPick }: { info: DemoInfo; onPick: (role: DemoRole) => Promise<void> }) {
  const [busy, setBusy] = useState<DemoRole | null>(null)
  const [error, setError] = useState('')
  async function pick(role: DemoRole) {
    setBusy(role); setError('')
    try { await onPick(role) } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }
  return (
    <section className="flex flex-col gap-3" aria-label="Entrar a la demo">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Demo</span>
        <p className="text-[13px] font-semibold text-muted">Entra con un clic · los datos se reinician cada {info.minutes} min</p>
      </div>
      {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-[13px] font-semibold text-danger">{error}</div>}
      <div className="flex flex-col gap-2.5">
        {info.roles.map(r => (
          <button key={r.role} type="button" onClick={() => pick(r.role)} disabled={busy !== null}
            className="press group flex items-center gap-3.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-left transition-colors hover:border-primary hover:bg-primary-soft disabled:opacity-60">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Icon name={busy === r.role ? 'progress_activity' : ICONS[r.role]} size={22} className={busy === r.role ? 'animate-spin' : ''} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">{r.label}</span>
              <span className="block truncate text-[13px] text-muted">{r.hint}</span>
            </span>
            <Icon name="arrow_forward" size={20} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </section>
  )
}
