import type { EstadoInscripcion, Inscripcion } from '../models/inscripcion'
import type { ItemResponse, PaginatedResponse } from '../types/api'
import { apiRequest, apiRequestConEstado, authHeaders } from './api'

// De una inscripción solo se modifica el estado (contrato).
export interface ActualizarInscripcionDTO {
  estado: EstadoInscripcion
}

export interface InscripcionesQuery {
  page: number
  limit: number
  alumnoId: string // '' = todos
  claseId: string // '' = todas
  fecha: string // AAAA-MM-DD, '' = cualquier fecha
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

// PATCH /inscripciones/:id: cancelar libera el cupo y reactivar lo vuelve a ocupar.
export async function actualizarInscripcion(
  id: string,
  datos: ActualizarInscripcionDTO,
  signal?: AbortSignal,
): Promise<Inscripcion> {
  const response = await apiRequest<ItemResponse<Inscripcion>>(
    `/inscripciones/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: { estado: datos.estado },
      signal,
      headers: authHeaders(),
    },
  )

  return response.data
}

// POST /inscripciones: 201 si es nueva, 200 si reactiva una cancelada (contrato).
export async function inscribirse(
  alumnoId: number,
  claseId: number,
): Promise<Inscripcion> {
  const response = await apiRequest<ItemResponse<Inscripcion>>(
    '/inscripciones',
    {
      method: 'POST',
      body: { alumnoId, claseId },
      headers: authHeaders(),
    },
  )

  return response.data
}

// POST /inscripciones desde el alta de Administración: además de la inscripción,
// indica si se creó (201) o si se reactivó una cancelada (200).
export async function crearInscripcion(
  alumnoId: number,
  claseId: number,
): Promise<{ inscripcion: Inscripcion; reactivada: boolean }> {
  const { status, data } = await apiRequestConEstado<ItemResponse<Inscripcion>>(
    '/inscripciones',
    {
      method: 'POST',
      body: { alumnoId, claseId },
      headers: authHeaders(),
    },
  )

  return { inscripcion: data.data, reactivada: status === 200 }
}

// DELETE /inscripciones/:id: la inscripción pasa a cancelada y libera el cupo.
export async function cancelarInscripcion(id: number): Promise<void> {
  await apiRequest<void>(`/inscripciones/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}
