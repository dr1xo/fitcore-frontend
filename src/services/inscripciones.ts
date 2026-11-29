import type { EstadoInscripcion, Inscripcion } from '../models/inscripcion'
import type { ItemResponse, PaginatedResponse } from '../types/api'
import { ApiError, apiRequest } from './api'
import { loadSession } from './session'

export interface ActualizarInscripcionDTO {
  alumnoId: number
  claseId: number
  fechaInscripcion: string
  estado: EstadoInscripcion
}

export interface InscripcionesQuery {
  page: number
  limit: number
  alumnoId: string // '' = todos
  claseId: string // '' = todas
  fecha: string // AAAA-MM-DD, '' = cualquier fecha
}

// El back exige sesión en Inscripciones: se manda el token guardado al iniciar sesión.
function authHeaders(): Record<string, string> {
  const session = loadSession()

  if (!session) {
    throw new ApiError('No hay sesión iniciada', 401)
  }

  return { Authorization: `Bearer ${session.token}` }
}

// GET /inscripciones: las más recientes primero.
export async function getInscripciones(
  query: InscripcionesQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Inscripcion>> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    sortBy: 'fechaInscripcion',
    order: 'desc',
  })

  if (query.alumnoId) params.set('alumnoId', query.alumnoId)
  if (query.claseId) params.set('claseId', query.claseId)
  if (query.fecha) params.set('fecha', query.fecha)

  return apiRequest<PaginatedResponse<Inscripcion>>(
    `/inscripciones?${params}`,
    {
      signal,
      headers: authHeaders(),
    },
  )
}

export async function getInscripcion(
  id: string,
  signal?: AbortSignal,
): Promise<Inscripcion> {
  const response = await apiRequest<ItemResponse<Inscripcion>>(
    `/inscripciones/${encodeURIComponent(id)}`,
    { signal, headers: authHeaders() },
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
