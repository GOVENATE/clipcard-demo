import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Input } from '../../components/ui'
import { resetPassword } from '../../api/auth'
import { passwordError } from './validation'

export default function ResetPassword() {
  const navigate = useNavigate()
  const token = useSearchParams()[0].get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (passwordError(password)) next.password = passwordError(password)!
    if (confirm !== password) next.confirm = 'Las contraseñas no coinciden.'
    setErrors(next)
    if (Object.keys(next).length) return
    setLoading(true)
    await resetPassword(token, password)
    navigate('/login', { replace: true })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <h1 className="text-[34px] font-semibold leading-tight tracking-tight">Crea una nueva contraseña</h1>
      <Input label="Nueva contraseña" name="password" type="password" icon="lock" placeholder="••••••••••" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} error={errors.password} />
      <Input label="Confirmar contraseña" name="confirm" type="password" icon="lock" placeholder="••••••••••" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} error={errors.confirm} />
      <Button type="submit" full loading={loading}>Guardar contraseña</Button>
    </form>
  )
}
