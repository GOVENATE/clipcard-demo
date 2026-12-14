type Props<T extends string> = { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }

/** Control segmentado al estilo iOS: la pastilla blanca se desliza hacia la opción elegida. */
export function Segmented<T extends string>({ value, onChange, options }: Props<T>) {
  const index = Math.max(0, options.findIndex(o => o.value === value))
  return (
    <div role="tablist" className="relative grid rounded-[14px] bg-surface p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-[11px] bg-white shadow-[0_1px_3px_rgba(15,23,42,.14)] transition-transform duration-300 ease-[cubic-bezier(.3,.7,.4,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map(o => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={`relative z-10 h-11 cursor-pointer rounded-[11px] px-2 text-[14px] transition-colors ${value === o.value ? 'font-semibold text-primary' : 'font-medium text-muted'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
