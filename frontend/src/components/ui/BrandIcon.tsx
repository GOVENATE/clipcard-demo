import { useId } from 'react'

export type Brand = 'google' | 'instagram' | 'facebook' | 'tiktok' | 'whatsapp' | 'website' | 'wifi' | 'menu' | 'promos' | 'loyalty' | 'social' | 'roulette'

// Trazados oficiales de cada marca (los mismos que usa la landing en sus tarjetas).
const TIKTOK = 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07Z'
const WHATSAPP = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z'
const WIFI = 'M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z'
const FACEBOOK = 'M13.4 21V13.7H15.9L16.3 10.9H13.4V9.1C13.4 8.3 13.6 7.7 14.8 7.7H16.4V5.2C16.1 5.2 15.2 5.1 14.2 5.1C12 5.1 10.6 6.4 10.6 8.8V10.9H8.1V13.7H10.6V21Z'
const FORK = 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z'
const TAG = 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z'
const STAR = 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z'
const GLOBE = 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z'

const Glyph = ({ d, size, dx = 0, dy = 0, fill = '#fff' }: { d: string; size: number; dx?: number; dy?: number; fill?: string }) => {
  const offset = (38 - size) / 2
  return (
    <svg x={offset + dx} y={offset + dy} width={size} height={size} viewBox="0 0 24 24">
      <path d={d} fill={fill} />
    </svg>
  )
}

const Disc = ({ fill }: { fill: string }) => <circle cx={19} cy={19} r={19} fill={fill} />

/** Logo redondo de una marca. Sirve en chips, listas y encabezados. `social` junta WhatsApp, Facebook, Instagram y TikTok en uno. */
export function BrandIcon({ brand, size = 40, className = '' }: { brand: Brand; size?: number; className?: string }) {
  const gradient = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 38 38" className={`shrink-0 ${className}`} role="img" aria-label={brand === 'social' ? 'Redes sociales' : brand}>
      {brand === 'social' ? (
        <>
          <Disc fill="#fff" />
          <circle cx={19} cy={19} r={18.5} fill="none" stroke="#E2E8F0" />
          {([['whatsapp', 4.6, 4.6], ['facebook', 19.4, 4.6], ['instagram', 4.6, 19.4], ['tiktok', 19.4, 19.4]] as const).map(([b, x, y]) => (
            <svg key={b} x={x} y={y} width={14} height={14} viewBox="0 0 38 38"><Mark brand={b} gradient={`${gradient}-${b}`} /></svg>
          ))}
        </>
      ) : <Mark brand={brand} gradient={gradient} />}
    </svg>
  )
}

function Mark({ brand, gradient }: { brand: Exclude<Brand, 'social'>; gradient: string }) {
  return (
    <>
      {brand === 'google' && (
        <>
          <Disc fill="#fff" />
          <circle cx={19} cy={19} r={18.5} fill="none" stroke="#E2E8F0" />
          <svg x={7.5} y={7.5} width={23} height={23} viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
        </>
      )}
      {brand === 'instagram' && (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#feda77" />
              <stop offset=".35" stopColor="#f58529" />
              <stop offset=".65" stopColor="#dd2a7b" />
              <stop offset="1" stopColor="#8134af" />
            </linearGradient>
          </defs>
          <circle cx={19} cy={19} r={19} fill={`url(#${gradient})`} />
          <g fill="none" stroke="#fff" strokeWidth={2.3}>
            <rect x={9.5} y={9.5} width={19} height={19} rx={5.5} />
            <circle cx={19} cy={19} r={4.7} />
          </g>
          <circle cx={24.3} cy={13.7} r={1.4} fill="#fff" />
        </>
      )}
      {brand === 'facebook' && (
        <>
          <Disc fill="#1877f2" />
          <Glyph d={FACEBOOK} size={38} />
        </>
      )}
      {brand === 'tiktok' && (
        <>
          <Disc fill="#000" />
          <Glyph d={TIKTOK} size={19.7} dx={-0.95} dy={-0.95} fill="#25f4ee" />
          <Glyph d={TIKTOK} size={19.7} dx={0.95} dy={0.95} fill="#fe2c55" />
          <Glyph d={TIKTOK} size={19.7} />
        </>
      )}
      {brand === 'whatsapp' && (
        <>
          <Disc fill="#25d366" />
          <Glyph d={WHATSAPP} size={23} />
        </>
      )}
      {brand === 'website' && (
        <>
          <Disc fill="#2F5BFF" />
          <Glyph d={GLOBE} size={22} />
        </>
      )}
      {brand === 'menu' && (
        <>
          <Disc fill="#7c4715" />
          <Glyph d={FORK} size={22} />
        </>
      )}
      {brand === 'promos' && (
        <>
          <Disc fill="#f59e0b" />
          <Glyph d={TAG} size={21} />
        </>
      )}
      {brand === 'roulette' && (
        <>
          <Disc fill="#ec4899" />
          <g transform="translate(19 19)">
            {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d="M0 0 L0 -10.5 A10.5 10.5 0 0 1 9.09 -5.25 Z" fill={i % 2 ? '#fff' : '#fde68a'} transform={`rotate(${i * 60})`} />)}
            <circle r={2.6} fill="#ec4899" stroke="#fff" strokeWidth={1.4} />
          </g>
          <path d="M19 5.2 l2.6 4.2 h-5.2 z" fill="#fff" />
        </>
      )}
      {brand === 'loyalty' && (
        <>
          <Disc fill="#7c3aed" />
          <Glyph d={STAR} size={22} />
        </>
      )}
      {brand === 'wifi' && (
        <>
          <Disc fill="#1f6bff" />
          <Glyph d={WIFI} size={22.85} />
        </>
      )}
    </>
  )
}
