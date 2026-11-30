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

  const me = await apiRequest<ItemResponse<{ alumnoId?: number }>>('/auth/me', {
    signal,
    headers,
  })
  const alumnoId = me.data.alumnoId
  if (alumnoId === undefined) return null

  const response = await apiRequest<ItemResponse<Alumno>>(
    `/alumnos/${alumnoId}`,
    { signal, headers },
  )
  return response.data
}

// Datos que recibe el POST: el servidor pone id, fechaAlta y estado.
export type CrearAlumnoDTO = Omit<Alumno, 'id' | 'fechaAlta' | 'estado'>

// POST /alumnos
export async function createAlumno(
  datos: CrearAlumnoDTO,
  signal?: AbortSignal,
): Promise<Alumno> {
  const response = await apiRequest<ItemResponse<Alumno>>('/alumnos', {
    method: 'POST',
    body: datos,
    signal,
  })
  return response.data
}

export interface UsuarioDisponible {
  id: number
  nombre: string
  email: string
}

// Usuarios con perfil Alumno que todavía no tienen un alumno asociado.
// GET /usuarios es solo de Administración, por eso lleva el token.
export async function getUsuariosSinAlumno(
  signal?: AbortSignal,
): Promise<UsuarioDisponible[]> {
  const session = loadSession()
  if (!session) throw new ApiError('No hay sesión iniciada', 401)

  const usuarios = await apiRequest<PaginatedResponse<UsuarioDisponible>>(
    '/usuarios?perfil=Alumno&activo=true&sortBy=id&order=desc&limit=100',
    { signal, headers: { Authorization: `Bearer ${session.token}` } },
  )

  // IDs de usuario que ya tienen alumno (incluye alumnos dados de baja).
  // Se recorren todas las páginas del listado.
  const conAlumno = new Set<number>()
  let page = 1
  let totalPages = 1
  while (page <= totalPages) {
    const response = await getAlumnos(
      { page, limit: 100, search: '', estado: '' },
      signal,
    )
    response.data.forEach((alumno) => conAlumno.add(alumno.usuarioId))
    totalPages = response.meta.totalPages
    page += 1
  }

  return usuarios.data.filter((usuario) => !conAlumno.has(usuario.id))
}
