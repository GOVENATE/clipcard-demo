import { useState } from 'react'
import type { PageTheme } from '../../api/types'
import { fileUrl } from '../../api/client'
import { Icon, useToast } from '../ui'
import { prepareImage } from './prepareImage'
import { colorTheme, THEMES, type MiniTheme } from './themes'

const PRESET_COLORS = ['#2f5bff', '#e11d48', '#16a34a', '#f59e0b', '#7c3aed', '#0f766e', '#111827', '#db2777']

/** Vista previa chiquita del mini sitio: el fondo, el nombre y tres accesos. */
function Preview({ theme, photo }: { theme: MiniTheme; photo?: string | null }) {
  const card = theme.cards === 'dark' ? '#1a2034' : '#ffffff'
  return (
    <span className="relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl px-2.5" style={{ background: theme.bg }}>
      {photo && <><img src={photo} alt="" className="absolute inset-0 size-full object-cover" /><span className="absolute inset-0 bg-black/35" /></>}
      <span className="relative size-4 rounded-md bg-white/90 shadow-sm" />
      <span className={`relative mb-0.5 h-1 w-8 rounded-full ${theme.ink === 'light' ? 'bg-white/90' : 'bg-black/60'}`} />
      {[0, 1, 2].map(i => <span key={i} className="relative h-2.5 w-full rounded-[5px] shadow-sm" style={{ background: card }} />)}
    </span>
  )
}

/**
 * Elige cómo se ve el mini sitio: diseños listos (claros, oscuros y degradados tipo Instagram),
 * un color propio o una foto de fondo del negocio.
 */
export function ThemePicker({ value, onChange, background, onBackground, upload }: {
  value: PageTheme; onChange: (t: PageTheme) => void
  background?: string | null; onBackground?: (url: string | null, theme: PageTheme) => void; upload?: (file: File) => Promise<string>
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const custom = value.startsWith('c:') ? value.slice(2) : null
  const [color, setColor] = useState(custom ?? '#2f5bff')
  const pickColor = (c: string) => { setColor(c); onChange(`c:${c}`) }
  const pickPhoto = async (file?: File) => {
    if (!file || !upload || !onBackground) return
    setBusy(true)
    try { onBackground(await upload(await prepareImage(file, { square: false, size: 1400 })), 'photo') } catch (e) { toast((e as Error).message) }
    setBusy(false)
  }

  const tile = (on: boolean) => `flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 p-1.5 transition-colors ${on ? 'border-primary bg-primary/5' : 'border-transparent'}`
  const label = (on: boolean) => `text-[12px] leading-none ${on ? 'font-semibold text-primary' : 'font-medium text-muted'}`
  const bg = fileUrl(background ?? null)

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold">Diseño de tu mini sitio</span>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {THEMES.map(t => (
          <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={tile(value === t.id)}>
            <Preview theme={t} />
            <span className={label(value === t.id)}>{t.label}</span>
          </button>
        ))}
        <button type="button" aria-pressed={!!custom} onClick={() => pickColor(color)} className={tile(!!custom)}>
          <Preview theme={colorTheme(color)} />
          <span className={label(!!custom)}>Mi color</span>
        </button>
        {upload && onBackground && (
          <label className={tile(value === 'photo')} aria-busy={busy}>
            {bg ? <Preview theme={{ ...THEMES[1]!, cards: 'light' }} photo={bg} /> : (
              <span className="grid aspect-[3/4] w-full place-items-center rounded-xl border-2 border-dashed border-line text-muted">
                <Icon name={busy ? 'progress_activity' : 'add_photo_alternate'} size={22} className={busy ? 'animate-spin' : ''} />
              </span>
            )}
            <span className={label(value === 'photo')}>{busy ? 'Subiendo…' : 'Mi foto'}</span>
            <input type="file" accept="image/*" className="sr-only" disabled={busy}
              onClick={e => { if (bg && value !== 'photo') { e.preventDefault(); onChange('photo') } }}
              onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        )}
      </div>

      {custom && (
        <div className="anim-fade-up flex flex-wrap items-center gap-2 rounded-2xl bg-surface p-2.5">
          {PRESET_COLORS.map(c => (
            <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => pickColor(c)}
              className={`size-8 cursor-pointer rounded-full ring-offset-2 ${color === c ? 'ring-2 ring-primary' : ''}`} style={{ background: c }} />
          ))}
          <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-primary ring-1 ring-line">
            <Icon name="palette" size={16} />Otro
            <input type="color" value={color} onChange={e => pickColor(e.target.value)} className="sr-only" />
          </label>
        </div>
      )}
      {value === 'photo' && bg && (
        <div className="anim-fade-up flex items-center gap-3 text-[13px] font-semibold">
          <label className="flex cursor-pointer items-center gap-1 text-primary">
            <Icon name="upload" size={16} />Cambiar foto de fondo
            <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <button type="button" onClick={() => onBackground?.(null, 'light')} className="cursor-pointer text-muted">Quitar</button>
        </div>
      )}
    </div>
  )
}
