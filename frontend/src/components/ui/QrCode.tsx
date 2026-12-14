import { useMemo } from 'react'
import { qrSvg } from './qr'

export function QrCode({ value, className = '' }: { value: string; className?: string }) {
  const svg = useMemo(() => qrSvg(value), [value])
  return <div role="img" aria-label="Código QR" className={`[&>svg]:block [&>svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />
}
