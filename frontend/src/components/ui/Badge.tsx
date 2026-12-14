const tones = {
  blue: 'bg-indigo-100 text-primary',
  amber: 'bg-amber-100 text-amber-700',
  sky: 'bg-sky-100 text-sky-700',
  green: 'bg-green-100 text-green-700',
  gray: 'bg-slate-100 text-muted',
  slate: 'bg-slate-100 text-slate-600',
  red: 'bg-red-100 text-red-700',
  violet: 'bg-violet-100 text-violet-700',
}
export type Tone = keyof typeof tones

// Estados del sistema → color, compartidos en todo el admin.
const statusTone: Record<string, Tone> = {
  Disponible: 'blue', 'Pendiente de programación': 'amber', Asignada: 'sky', Activa: 'green', Desactivada: 'gray',
  Programada: 'blue', Verificada: 'green', Error: 'red',
  'Pedido recibido': 'slate', Pagado: 'blue', Preparando: 'amber', Enviado: 'blue', Entregado: 'green', Cancelado: 'red',
  Máster: 'blue', Plus: 'violet', Prueba: 'green', 'Al día': 'green', Vencida: 'red', Cancelada: 'gray', 'Pago pendiente': 'amber',
  'En proceso': 'amber', Completado: 'green', Borrador: 'gray', Suspendida: 'red', Inactivo: 'gray', Activo: 'green',
}

export function Badge({ children, tone }: { children: string; tone?: Tone }) {
  return (
    <span className={`inline-flex h-[23px] shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${tones[tone ?? statusTone[children] ?? 'gray']}`}>
      {children}
    </span>
  )
}
