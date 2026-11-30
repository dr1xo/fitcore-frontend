import type { ClaseDetalle } from '../models/clase'
import type { Inscripcion } from '../models/inscripcion'
import type { PaginatedResponse } from '../types/api'
import { apiRequest, authHeaders } from './api'
import { getClase } from './clases'

export interface DetalleMiClase {
  clase: ClaseDetalle
  inscripciones: Inscripcion[]
}

export async function getDetalleMiClase(
  id: number,
  signal?: AbortSignal,
): Promise<DetalleMiClase> {
  const clase = await getClase(String(id), signal)

  const inscripciones: Inscripcion[] = []
  let page = 1

  while (true) {
    const params = new URLSearchParams({
      page: String(page),
      limit: '100',
      claseId: String(id),
      estado: 'activa',
      sortBy: 'fechaInscripcion',
      order: 'desc',
    })

    const resultado = await apiRequest<PaginatedResponse<Inscripcion>>(
      `/inscripciones?${params}`,
      {
        signal,
        headers: authHeaders(),
      },
    )

    inscripciones.push(...resultado.data)

    if (page >= resultado.meta.totalPages) break
    page++
  }

  return { clase, inscripciones }
}
