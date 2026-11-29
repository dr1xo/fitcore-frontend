import type {
  EstadoInscripcion,
  Inscripcion,
} from '../models/inscripcion'
import type { ItemResponse } from '../types/api'
import { apiGet, apiRequest } from './api'

export interface ActualizarInscripcionDTO {
  alumnoId: number
  claseId: number
  fechaInscripcion: string
  estado: EstadoInscripcion
}

export async function getInscripcion(
  id: string,
  signal?: AbortSignal,
): Promise<Inscripcion> {
  const response = await apiGet<ItemResponse<Inscripcion>>(
    `/inscripciones/${encodeURIComponent(id)}`,
    signal,
  )

  return response.data
}

export async function actualizarInscripcion(
  id: string,
  datos: ActualizarInscripcionDTO,
  signal?: AbortSignal,
): Promise<Inscripcion> {
  const response = await apiRequest<ItemResponse<Inscripcion>>(
    `/inscripciones/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: datos,
      signal,
    },
  )

  return response.data
}