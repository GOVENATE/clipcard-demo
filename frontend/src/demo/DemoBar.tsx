import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon, useToast } from '../components/ui'
import { useAuth } from '../auth/useAuth'
import { loadDemo, useDemo } from './useDemo'

const pad = (n: number) => String(n).padStart(2, '0')

/** Píldora flotante de la demo: cuánto falta para el reinicio, WhatsApp de ventas y salir a la portada. */
export function DemoBar() {
  const [info, setInfo] = useDemo()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { pathname } = useLocation()
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState(true)

  useEffect(() => {
    if (!info) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [info])

  const left = info ? Math.max(0, Math.round((Date.parse(info.resetsAt) - now) / 1000)) : 1
  // Al llegar a cero se espera a que termine el reinicio; la sesión anterior ya no existe, así que se vuelve a elegir rol.
  useEffect(() => {
    if (left > 0) return
    const t = setTimeout(() => {
      void loadDemo(true).then(d => {
        if (d) setInfo(d)
        if (user) { navigate('/', { replace: true }); logout(); toast('La demo se reinició con datos nuevos. Vuelve a entrar.') }
      })
    }, 15000)
    return () => clearTimeout(t)
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  // En la portada de la demo (ya trae su contador) y en la MiniWeb pública no estorba.
  if (!info || pathname === '/' || pathname.startsWith('/r/') || pathname.startsWith('/prueba')) return null
  // Con sesión hay barra de navegación abajo en el celular: la píldora va encima de ella.
  const bottom = user ? 'bottom-[calc(env(safe-area-inset-bottom)+88px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+12px)]'
  const clock = left > 0 ? `${Math.floor(left / 60)}:${pad(left % 60)}` : 'Reiniciando…'
  const wa = `https://wa.me/${info.whatsapp}?text=${encodeURIComponent('Hola, probé la demo de ClipCard y quiero más información.')}`

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} aria-label="Ver la barra de la demo"
      className={`press fixed right-3 z-50 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white shadow-lg ${bottom} lg:bottom-5 lg:right-5`}>
      Demo · {clock}
    </button>
  )
  return (
    <div role="status" className={`fixed inset-x-3 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-ink/95 py-2 pl-3 pr-2 text-white shadow-2xl backdrop-blur ${bottom} lg:inset-x-auto lg:bottom-5 lg:right-5`}>
      <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">Demo</span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="hidden text-[12px] text-white/70 sm:block">Datos de ejemplo · se reinicia en</span>
        <span className="block whitespace-nowrap text-[11px] text-white/70 sm:hidden">Reinicio en</span>
        <span className="block font-mono text-[14px] font-bold tabular-nums">{clock}</span>
      </span>
      {user && (
        <button type="button" onClick={() => { navigate('/'); logout() }} title="Salir de la demo"
          className="press grid size-9 place-items-center rounded-xl bg-white/10 hover:bg-white/20" aria-label="Salir de la demo">
          <Icon name="logout" size={20} />
        </button>
      )}
      <a href={wa} target="_blank" rel="noreferrer" className="press flex h-9 items-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-[13px] font-bold text-white hover:brightness-95">
        <Icon name="chat" size={18} fill /> <span className="sm:hidden">Lo quiero</span><span className="hidden sm:inline">Quiero ClipCard</span>
      </a>
      <button type="button" onClick={() => setOpen(false)} aria-label="Ocultar" className="press grid size-9 place-items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white">
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}
