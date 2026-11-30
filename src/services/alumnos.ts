import type { Alumno, AlumnoEstado } from '../types/alumno'
import type { ItemResponse, PaginatedResponse } from '../types/api'
import { ApiError, apiGet, apiRequest } from './api'
import { loadSession } from './session'

export interface AlumnosQuery {
  page: number
  limit: number
  search: string
  estado: '' | AlumnoEstado // '' = todos
}


// GET /alumnos?page=1&limit=10&search=gomez&estado=activo
export function getAlumnos(
  query: AlumnosQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Alumno>> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })
  if (query.search) params.set('search', query.search)
  if (query.estado) params.set('estado', query.estado)

  return apiGet<PaginatedResponse<Alumno>>(`/alumnos?${params}`, signal)
}

// GET /alumnos/:id
export async function getAlumno(
  id: string,
  signal?: AbortSignal,
): Promise<Alumno> {
  const response = await apiGet<ItemResponse<Alumno>>(
    `/alumnos/${encodeURIComponent(id)}`,
    signal,
  )
  return response.data
}

// Datos que recibe el PUT: todos los del alumno, menos los que pone el servidor.
export type ActualizarAlumnoDTO = Omit<Alumno, 'id' | 'fechaAlta'>

// PUT /alumnos/:id
export async function updateAlumno(
  id: string,
  datos: ActualizarAlumnoDTO,
  signal?: AbortSignal,
): Promise<Alumno> {
  const response = await apiRequest<ItemResponse<Alumno>>(
    `/alumnos/${encodeURIComponent(id)}`,
    { method: 'PUT', body: datos, signal },
  )
  return response.data
}

// Datos del alumno logueado. El alumnoId sale de /auth/me (la sesión), nunca de la URL,
// así que el alumno solo puede pedir sus propios datos. Devuelve null si el usuario
// no tiene un alumno asociado.
export async function getMiAlumno(
  signal?: AbortSignal,
): Promise<Alumno | null> {
  const session = loadSession()
  if (!session) throw new ApiError('No hay sesión iniciada', 401)

  const headers = { Authorization: `Bearer ${session.token}` }

  const me = await apiRequest<ItemResponse<{ alumnoId?: number }>>(
    '/auth/me',
    { signal, headers },
  )
  const alumnoId = me.data.alumnoId
  if (alumnoId === undefined) return null

  const response = await apiRequest<ItemResponse<Alumno>>(
    `/alumnos/${alumnoId}`,
    { signal, headers },
  )
  return response.data
}