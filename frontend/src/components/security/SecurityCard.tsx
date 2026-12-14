import { useEffect, useState } from 'react'
import { Icon, useToast } from '../ui'
import { closeOtherSessions, closeSession, listSessions, type OpenSession } from '../../api/auth'
import { useAuth } from '../../auth/useAuth'

const ago = (iso: string | null) => {
  if (!iso) return '—'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 2) return 'Ahora'
  if (m < 60) return `Hace ${m} min`
  if (m < 60 * 24) return `Hace ${Math.round(m / 60)} h`
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

/** Seguridad de la cuenta: sesiones abiertas (dónde está iniciada) y cerrarlas. */
export function SecurityCard() {
  const toast = useToast()
  const { user } = useAuth()
  const [sessions, setSessions] = useState<OpenSession[] | null>(null)
  const load = () => listSessions().then(setSessions).catch(() => setSessions([]))
  useEffect(() => { void load() }, [])
  if (!user) return null

  return (
    <div className="flex flex-col gap-4">
      <div className="ui-card overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
          <b className="text-[15px]">Sesiones abiertas</b>
          {sessions && sessions.length > 1 && <button type="button" onClick={async () => { await closeOtherSessions(); toast('Cerramos tus otras sesiones'); void load() }} className="cursor-pointer text-[13px] font-semibold text-danger">Cerrar las demás</button>}
        </div>
        {!sessions ? <p className="px-4 pb-4 text-[13px] text-muted">Cargando…</p> : sessions.map(s => (
          <div key={s.id} className="flex items-center gap-3 border-t border-line px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-muted"><Icon name={/iPhone|Android/.test(s.device) ? 'smartphone' : 'computer'} size={20} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{s.device}{s.current && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">Esta sesión</span>}</p>
              <p className="truncate text-[12px] text-muted">{s.ip ?? 'IP desconocida'} · {ago(s.lastUsedAt)}</p>
            </div>
            {!s.current && <button type="button" onClick={async () => { await closeSession(s.id); void load() }} className="shrink-0 cursor-pointer text-[13px] font-semibold text-muted hover:text-danger">Cerrar</button>}
          </div>
        ))}
        <p className="border-t border-line px-4 py-2.5 text-[12px] text-muted">Las sesiones se cierran solas: {user.role === 'admin' ? '12 horas' : '30 días'} después de entrar.</p>
      </div>

    </div>
  )
}
