import type { CSSProperties, ReactNode } from 'react'
import { Icon } from './Icon'

export type Column<T> = { key: string; header: string; render: (row: T) => ReactNode; className?: string }

type Props<T> = {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  onRowClick?: (row: T) => void
  empty?: ReactNode
  /** Tarjeta propia para el teléfono; si no, se arma sola con las columnas. */
  mobile?: (row: T) => ReactNode
}

export function Table<T>({ columns, rows, rowKey, onRowClick, empty, mobile }: Props<T>) {
  // En el teléfono: la columna sin título (p. ej. una casilla) va a la izquierda, la primera con título es el encabezado y el resto, pares etiqueta · valor.
  const lead = columns.find(c => !c.header)
  const [head, ...rest] = columns.filter(c => c.header)
  return (
    <>
    <div className="flex flex-col gap-2.5 sm:hidden">
      {rows.map((r, i) => {
        const body = mobile ? mobile(r) : (
          <div className="flex items-start gap-3">
            {lead && <div className="pt-0.5" onClick={e => e.stopPropagation()}>{lead.render(r)}</div>}
            <div className="min-w-0 flex-1">
              {head && <div className="mb-2 flex items-center justify-between gap-2 text-[15px]"><div className="min-w-0 truncate">{head.render(r)}</div>{onRowClick && <Icon name="chevron_right" size={20} className="shrink-0 text-subtle" />}</div>}
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
                {rest.map(c => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{c.header}</dt>
                    <dd className="mt-0.5 min-w-0 break-words [&_*]:whitespace-normal">{c.render(r)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )
        return (
          <div key={rowKey(r)} onClick={onRowClick && (() => onRowClick(r))} style={{ '--d': `${Math.min(i, 10) * 0.035}s` } as CSSProperties}
            className={`ui-card anim-fade-up rounded-2xl border border-line bg-white p-4 ${onRowClick ? 'press cursor-pointer active:bg-surface' : ''}`}>
            {body}
          </div>
        )
      })}
      {rows.length === 0 && <div className="rounded-2xl border border-line bg-white">{empty ?? <EmptyState icon="search_off" title="Sin resultados" text="Prueba con otros filtros o términos de búsqueda." />}</div>}
    </div>
    <div className="ui-card hidden overflow-x-auto rounded-2xl border border-line bg-white sm:block">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {columns.map(c => <th key={c.key} className={`px-4 py-3 text-[12px] font-semibold text-muted ${c.className ?? ''}`}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={rowKey(r)} onClick={onRowClick && (() => onRowClick(r))}
              className={`border-b border-line transition-colors last:border-0 ${onRowClick ? 'cursor-pointer hover:bg-surface' : ''}`}>
              {columns.map(c => <td key={c.key} className={`px-4 py-3.5 ${c.className ?? ''}`}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (empty ?? <EmptyState icon="search_off" title="Sin resultados" text="Prueba con otros filtros o términos de búsqueda." />)}
    </div>
    </>
  )
}

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-surface text-muted"><Icon name={icon} size={24} /></div>
      <p className="font-bold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
