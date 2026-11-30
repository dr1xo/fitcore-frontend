import { CUOTA_ESTADO_LABEL, type CuotaEstado } from '../types/cuota'

interface CuotaEstadoBadgeProps {
  estado: CuotaEstado
}

export function CuotaEstadoBadge({ estado }: CuotaEstadoBadgeProps) {
  return (
    <span className={`badge badge--${estado}`}>
      {CUOTA_ESTADO_LABEL[estado]}
    </span>
  )
}
