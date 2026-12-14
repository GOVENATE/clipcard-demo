import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button, Icon, Input, Logo } from '../../components/ui'
import { passwordError } from './validation'
import { changePassword } from '../../api/auth'
import { homeFor, useAuth } from '../../auth/useAuth'

/** Primera vez con contraseña temporal (vendedores y staff nuevos): crea la tuya y sigue. */
export default function ForceChangePassword() {
  const { user, passwordChanged, logout } = useAuth()
  const navigate = useNavigate()
  const [temp, setTemp] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user) return <Navigate to="/login" replace />
  if (!user.mustChangePassword) return <Navigate to={homeFor(user)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null)
    const pw = passwordError(next)
    if (pw) return setError(pw)
    if (next !== again) return setError('Las contraseñas no coinciden.')
    if (next === temp) return setError('Usa una contraseña distinta a la temporal.')
    setBusy(true)
    try { await changePassword(temp, next); passwordChanged(); navigate(homeFor(user), { replace: true }) } catch (err) { setError((err as Error).message) }
    setBusy(false)
  }

  return (
    <div className="theme-apple grid min-h-svh place-items-center bg-surface px-5 py-10" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif' }}>
      <form onSubmit={submit} className="anim-fade-up flex w-full max-w-sm flex-col gap-4">
        <div className="flex justify-center"><Logo /></div>
        <div className="flex flex-col items-center gap-3 rounded-[28px] bg-white px-6 pb-6 pt-8 text-center shadow-[0_1px_2px_rgba(0,0,0,.04),0_18px_40px_-24px_rgba(0,0,0,.18)]">
          <span className="grid size-16 place-items-center rounded-[20px] bg-gradient-to-b from-[#5AC8FA] to-[#007AFF] text-white"><Icon name="lock_reset" size={34} /></span>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">Crea tu contraseña</h1>
          <p className="text-[15px] text-muted">Hola {user.name.split(' ')[0]}, entraste con una contraseña temporal. Crea la tuya para empezar.</p>
          <div className="mt-2 flex w-full flex-col gap-3 text-left">
            <Input label="Contraseña temporal" type="password" autoComplete="current-password" value={temp} onChange={e => setTemp(e.target.value)} />
            <Input label="Nueva contraseña" type="password" autoComplete="new-password" placeholder="10+ caracteres, letras y números" value={next} onChange={e => setNext(e.target.value)} />
            <Input label="Repite la nueva contraseña" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} />
          </div>
          {error && <p className="w-full rounded-xl bg-red-50 px-3 py-2 text-left text-[13px] font-semibold text-danger">{error}</p>}
          <Button type="submit" full loading={busy} className="mt-1 h-[52px] text-[17px]">Guardar y continuar</Button>
        </div>
        <button type="button" onClick={() => { logout(); navigate('/login') }} className="cursor-pointer text-center text-[14px] text-muted">Salir</button>
      </form>
    </div>
  )
}
