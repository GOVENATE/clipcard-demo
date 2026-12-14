import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon } from './Icon'

type Props = InputHTMLAttributes<HTMLInputElement> & { label?: string; icon?: string | ReactNode; error?: string }

export function Input({ label, icon, error, type = 'text', className = '', id, ...rest }: Props) {
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  const inputId = id ?? rest.name
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      {label && <label htmlFor={inputId} className="text-[13px] font-semibold text-ink">{label}</label>}
      <div className={`ui-field flex h-[46px] items-center gap-2.5 rounded-xl border bg-white px-3.5 transition-colors focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15 ${error ? 'border-danger' : 'border-line'}`}>
        {icon && (typeof icon === 'string' ? <Icon name={icon} size={18} className="text-muted" /> : icon)}
        <input
          id={inputId}
          type={isPassword && show ? 'text' : type}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          {...rest}
        />
        {isPassword && (
          <button type="button" onClick={() => setShow(!show)} className="text-muted hover:text-ink cursor-pointer" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            <Icon name={show ? 'visibility_off' : 'visibility'} size={18} />
          </button>
        )}
      </div>
      {error && <p className="text-xs font-semibold text-danger">{error}</p>}
    </div>
  )
}
