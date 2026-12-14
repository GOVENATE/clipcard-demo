import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button, Icon, Input } from '../../components/ui'
import { sendResetLink } from '../../api/auth'
import { isEmail } from './validation'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!isEmail(email)) return setError('Ingresa un correo válido.')
    setError(undefined)
    setLoading(true)
    await sendResetLink(email)
    setLoading(false)
    setSent(true)
  }

  const back = (
    <Link to="/login" className="flex items-center justify-center gap-1.5 text-[13px] font-bold text-primary hover:underline">
      <Icon name="arrow_back" size={16} /> Volver a iniciar sesión
    </Link>
  )

  if (sent)
    return (
      <div className="flex flex-col gap-6">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary"><Icon name="mark_email_read" size={28} /></div>
        <div className="flex flex-col gap-2">
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Revisa tu correo</h1>
          <p className="text-[15px] text-muted">Si <b className="text-ink">{email}</b> tiene una cuenta, te enviamos un enlace para restablecer tu contraseña.</p>
        </div>
        {back}
      </div>
    )

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Recupera tu contraseña</h1>
        <p className="text-[15px] text-muted">Te enviaremos un enlace a tu correo.</p>
      </div>
      <Input label="Correo electrónico" name="email" type="email" icon="mail" placeholder="tu@negocio.com" value={email} onChange={e => setEmail(e.target.value)} error={error} />
      <Button type="submit" full loading={loading}>Enviar enlace</Button>
      {back}
    </form>
  )
}
