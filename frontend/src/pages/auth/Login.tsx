import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Checkbox, Input, Logo } from '../../components/ui'
import { useAuth, homeFor } from '../../auth/useAuth'
import type { User } from '../../auth/types'
import { isEmail } from './validation'
import { safeNext } from '../../auth/next'
import { useDemo } from '../../demo/useDemo'
import { DemoRoles } from '../../demo/DemoRoles'

export default function Login() {
  const { login, demoLogin } = useAuth()
  const [demo] = useDemo()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const nextPath = safeNext(useSearchParams()[0].get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [loading, setLoading] = useState(false)
  const go = (user: User) => {
    if (user.mustChangePassword) { navigate('/crear-contrasena', { replace: true }); return }
    const back = user.role === 'client' && nextPath ? nextPath : from && from.startsWith(homeFor(user)) ? from : homeFor(user)
    navigate(back, { replace: true })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!isEmail(email)) next.email = 'Ingresa un correo válido.'
    if (!password) next.password = 'Ingresa tu contraseña.'
    setErrors(next)
    if (Object.keys(next).length) return
    setLoading(true)
    try {
      go(await login(email, password, remember))
    } catch (err) {
      setErrors({ form: (err as Error).message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-6 ${demo ? 'pb-20 lg:pb-0' : ''}`}>
      <Logo />
      <div className="flex flex-col gap-2">
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Bienvenido</h1>
        <p className="text-[15px] text-muted">
          {demo ? 'Prueba el panel de ClipCard con un negocio de ejemplo. Elige cómo quieres entrar.' : <>
            <span className="hidden lg:inline">Inicia sesión para continuar</span>
            <span className="lg:hidden">Administra tus ClipCards y consulta tus interacciones.</span>
          </>}
        </p>
      </div>
      {demo && <>
        <DemoRoles info={demo} onPick={async role => go(await demoLogin(role))} />
        <div className="flex items-center gap-3 text-[12px] font-semibold uppercase tracking-wide text-muted"><span className="h-px flex-1 bg-line" />o con tu cuenta<span className="h-px flex-1 bg-line" /></div>
      </>}
      {errors.form && <div className="rounded-xl bg-red-50 px-4 py-3 text-[13px] font-semibold text-danger">{errors.form}</div>}
      <Input label="Correo electrónico" name="email" type="email" icon="mail" placeholder="tu@negocio.com" autoComplete="email"
        value={email} onChange={e => setEmail(e.target.value)} error={errors.email} />
      <Input label="Contraseña" name="password" type="password" icon="lock" placeholder="••••••••••" autoComplete="current-password"
        value={password} onChange={e => setPassword(e.target.value)} error={errors.password} />
      <div className="flex items-center justify-between">
        <Checkbox checked={remember} onChange={setRemember}>Recordarme</Checkbox>
        <Link to="/recuperar" className="text-[13px] font-semibold text-primary hover:underline">¿Olvidaste tu contraseña?</Link>
      </div>
      <Button type="submit" full loading={loading}>Iniciar sesión</Button>
      <p className="text-center text-[13px] font-medium text-muted">
        ¿No tienes cuenta? <Link to={nextPath ? `/crear-cuenta?next=${encodeURIComponent(nextPath)}` : '/crear-cuenta'} className="font-bold text-primary hover:underline">Crear cuenta</Link>
      </p>
    </form>
  )
}
