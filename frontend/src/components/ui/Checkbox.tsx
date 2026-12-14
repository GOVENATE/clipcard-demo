import type { ReactNode } from 'react'
import { Icon } from './Icon'

type Props = { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }

export function Checkbox({ checked, onChange, children }: Props) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-muted">
      <input type="checkbox" className="sr-only" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className={`grid size-[18px] place-items-center rounded-[5px] border ${checked ? 'border-primary bg-primary text-white' : 'border-line bg-white'}`}>
        {checked && <Icon name="check" size={14} />}
      </span>
      {children}
    </label>
  )
}
