import { useEffect, useState } from 'react'

const KEY = 'clip-menu-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const saved = (): 'light' | 'dark' | null => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null } catch { return null } }

/**
 * Modo claro/oscuro del menú del cliente, igual para todos los negocios:
 * sigue al celular (y cambia si el cliente lo cambia) hasta que el cliente elige con el botón; esa elección se recuerda.
 * Pone data-menu-theme en <html> para que también lo tomen las hojas que se abren aparte (platillo, chat).
 */
export function useMenuTheme() {
  const [choice, setChoice] = useState(saved)
  const [system, setSystem] = useState(() => media().matches)
  useEffect(() => {
    const m = media()
    const on = (e: MediaQueryListEvent) => setSystem(e.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  const dark = choice ? choice === 'dark' : system

  useEffect(() => {
    const html = document.documentElement
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prevMeta = meta?.content
    html.dataset.menuTheme = dark ? 'dark' : 'light'
    html.style.colorScheme = dark ? 'dark' : 'light'
    if (meta) meta.content = dark ? '#000000' : '#ffffff'
    return () => { delete html.dataset.menuTheme; html.style.colorScheme = ''; if (meta && prevMeta) meta.content = prevMeta }
  }, [dark])

  const toggle = () => {
    const next = dark ? 'light' : 'dark'
    setChoice(next)
    try { localStorage.setItem(KEY, next) } catch { /* modo privado: solo dura esta visita */ }
  }
  return { dark, toggle }
}
