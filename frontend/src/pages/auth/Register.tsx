import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Input, Logo } from '../../components/ui'
import { LegalConsent } from '../../components/legal/LegalConsent'
import { useAuth } from '../../auth/useAuth'
import { ApiError } from '../../api/client'
import { isEmail, isPhone, passwordError } from './validation'
import { safeNext } from '../../auth/next'
import type { SignupLinkInfo } from '../../api/auth'

type Field = 'name' | 'email' | 'phone' | 'password' | 'confirm' | 'terms'

/** Crear cuenta. Con `link` (liga de cliente) muestra el negocio, rellena sus datos y la cuenta queda ligada a él. */
export default function Register({ link, token }: { link?: SignupLinkInfo; token?: string } = {}) {
  const { register } = useAuth()
  const navigate = useNavigate()
  const nextPath = safeNext(useSearchParams()[0].get('next'))
  const [form, setForm] = useState({ name: link?.ownerName ?? '', email: link?.email ?? '', phone: (link?.phone ?? '').replace(/^\+?52/, ''), password: '', confirm: '' })
  const [terms, setTerms] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [loading, setLoading] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = 'Ingresa tu nombre.'
    if (!isEmail(form.email)) next.email = 'Ingresa un correo válido.'
    if (!isPhone(form.phone)) next.phone = 'Ingresa un teléfono válido de 10 dígitos.'
    const pw = passwordError(form.password)
    if (pw) next.password = pw
    if (form.confirm !== form.password) next.confirm = 'Las contraseñas no coinciden.'
    if (!terms) next.terms = 'Debes aceptar los Términos y el Aviso de Privacidad para continuar.'
    setErrors(next)
    if (Object.keys(next).length) return
    setLoading(true)
    try {
      await register({ name: form.name, email: form.email, phone: form.phone, password: form.password, terms, marketing, ...(token ? { signupToken: token } : {}) })
      // Cuenta nueva: lo primero es agregar su tarjeta con el ID y la clave (o saltarlo).
      navigate(token ? '/app' : nextPath ?? '/app/bienvenida', { replace: true })
    } catch (err) {
      const field = (err as ApiError).field as Field | undefined
      setErrors({ [field ?? 'terms']: (err as Error).message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="lg:hidden"><Logo /></div>
      {link ? (
        <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface p-5 text-center">
          {link.logo
            ? <img src={link.logo} alt="" className="size-20 rounded-[20px] bg-white object-cover shadow-sm ring-1 ring-line" />
            : <span className="grid size-20 place-items-center rounded-[20px] bg-primary text-3xl font-bold text-white">{(link.business.trim()[0] ?? 'T').toUpperCase()}</span>}
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-primary">Prueba piloto ClipCard</p>
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{link.business}</h1>
            <p className="mt-1 text-[15px] text-muted">Llena tus datos y listo: ya tienes acceso a tu página y a tus ClipCards.</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Crear cuenta</h1>
          <p className="text-[15px] text-muted">Solo necesitamos lo básico para empezar.</p>
        </div>
      )}
      <Input label="Nombre" name="name" icon="person" placeholder="Tu nombre" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
      <Input label="Correo electrónico" name="email" type="email" icon="mail" placeholder="tu@negocio.com" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
      <Input label="WhatsApp" name="phone" type="tel" icon="chat" placeholder="55 1234 5678" autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
      <Input label="Contraseña" name="password" type="password" icon="lock" placeholder="••••••••••" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
      <Input label="Confirmar contraseña" name="confirm" type="password" icon="lock" placeholder="••••••••••" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
      <LegalConsent terms={terms} onTerms={setTerms} marketing={marketing} onMarketing={setMarketing} error={errors.terms} />
      <Button type="submit" full loading={loading}>{link ? 'Entrar a mi página' : 'Crear cuenta'}</Button>
      <p className="text-center text-[13px] font-medium text-muted">
        ¿Ya tienes cuenta? <Link to={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'} className="font-bold text-primary hover:underline">Iniciar sesión</Link>
      </p>
    </form>
  )
}
