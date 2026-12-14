export function BarChart({ data, height = 120, labels }: { data: number[]; height?: number; labels?: string[] }) {
  const max = Math.max(...data, 1)
  return (
    <div>
      <div className="flex items-end gap-1.5" style={{ height }}>
        {data.map((v, i) => (
          <div key={i} title={`${labels?.[i] ?? ''} ${v.toLocaleString('es-MX')}`.trim()}
            className={`flex-1 rounded-t-md transition-colors ${i === data.length - 1 ? 'bg-primary' : 'bg-indigo-200 hover:bg-indigo-300'}`}
            style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />
        ))}
      </div>
      {labels && (
        <div className="mt-2 flex gap-1.5 text-[10px] text-muted">
          {labels.map((l, i) => <span key={i} className="flex-1 text-center">{l}</span>)}
        </div>
      )}
    </div>
  )
}
