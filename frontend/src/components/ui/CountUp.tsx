import { useCountUp } from '../../hooks/useCountUp'

/** Número que cuenta hasta su valor (mini animación de las métricas del cliente). */
export function CountUp({ value }: { value: number }) {
  return <>{useCountUp(value).toLocaleString('es-MX')}</>
}
