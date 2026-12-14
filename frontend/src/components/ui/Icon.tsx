type Props = { name: string; size?: number; className?: string; fill?: boolean }

export function Icon({ name, size = 20, className = '', fill = false }: Props) {
  return (
    <span
      className={`material-symbols-rounded select-none ${className}`}
      style={{ fontSize: size, fontVariationSettings: `'FILL' ${fill ? 1 : 0}` }}
      aria-hidden
    >
      {name}
    </span>
  )
}
