import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, Icon, Input, Modal } from './ui'
import { setSecurityKeyAsker } from '../api/client'

/** Pide la clave de seguridad cuando el servidor la exige para guardar un cambio, y la devuelve a la petición que esperaba. */
export function SecurityKeyPrompt() {
  const [ask, setAsk] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const resolver = useRef<((v: string | null) => void) | null>(null)
  useEffect(() => {
    setSecurityKeyAsker(message => new Promise(resolve => { resolver.current = resolve; setKey(''); setAsk(message) }))
    return () => setSecurityKeyAsker(null)
  }, [])
  const finish = (v: string | null) => { resolver.current?.(v); resolver.current = null; setAsk(null) }
  const submit = (e: FormEvent) => { e.preventDefault(); if (key.length === 6) finish(key) }
  return (
    <Modal open={ask !== null} onClose={() => finish(null)} title="Clave de seguridad" width={400}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl bg-primary-soft p-3 text-[13px] text-primary"><Icon name="lock" size={20} /><span>{ask} Es la clave de 6 dígitos que te dio ClipCard; protege a dónde llevan tus tarjetas.</span></div>
        <Input label="Clave" type="password" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="000000" value={key} onChange={e => setKey(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => finish(null)}>Cancelar</Button>
          <Button type="submit" icon="lock_open" disabled={key.length !== 6}>Confirmar y guardar</Button>
        </div>
      </form>
    </Modal>
  )
}
