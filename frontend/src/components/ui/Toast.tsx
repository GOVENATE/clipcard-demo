import { useCallback, useState, type ReactNode } from 'react'
import { ToastContext } from './toastContext'
import { Icon } from './Icon'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const show = useCallback((m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(cur => (cur === m ? null : cur)), 2600)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      {msg && (
        <div role="status" className="anim-toast fixed bottom-[calc(env(safe-area-inset-bottom)+88px)] left-1/2 z-[60] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2 rounded-2xl bg-ink/95 px-4 py-3 text-sm font-semibold text-white shadow-[0_16px_40px_-12px_rgba(15,23,42,.5)] backdrop-blur lg:bottom-6">
          <Icon name="check_circle" size={18} className="text-green-400" />{msg}
        </div>
      )}
    </ToastContext.Provider>
  )
}
