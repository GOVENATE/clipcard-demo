/** Interruptor al estilo iOS: verde cuando está encendido. */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-default disabled:opacity-40 ${on ? 'bg-[#34C759]' : 'bg-[#E9E9EA]'}`}>
      <span className={`absolute left-[2px] top-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,.15),0_1px_1px_rgba(0,0,0,.16)] transition-transform duration-200 ease-[cubic-bezier(.3,.7,.4,1)] ${on ? 'translate-x-5' : ''}`} />
    </button>
  )
}
