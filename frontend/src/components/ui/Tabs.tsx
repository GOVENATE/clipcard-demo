type Props<T extends string> = { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }

export function Tabs<T extends string>({ value, onChange, options }: Props<T>) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-surface p-1 [scrollbar-width:none]">
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={`h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-4 text-sm transition-colors ${value === o.value ? 'bg-white font-bold text-primary shadow-sm' : 'font-medium text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
