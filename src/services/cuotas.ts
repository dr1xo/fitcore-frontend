import type { ItemResponse, PaginatedResponse } from '../types/api'
import type { Cuota, CuotaEstado } from '../types/cuota'
import { ApiError, apiGet, apiRequest, authHeaders } from './api'
import { loadSession } from './session'

export interface CuotasQuery {
  page: number
  limit: number
  alumnoId: string // '' = todos
  periodo: string // AAAA-MM, '' = todos
  estado: '' | CuotaEstado
}

export interface ActualizarCuotaDTO {
  monto: number
  fechaVencimiento: string // AAAA-MM-DD
}

export interface CrearCuotaDTO {
  alumnoId: number
  periodo: string // AAAA-MM
  monto: number
  fechaVencimiento: string // AAAA-MM-DD
}

// GET /cuotas?page=1&limit=10&alumnoId=15&periodo=2026-11&estado=vencida
export function getCuotas(
  query: CuotasQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Cuota>> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })
  if (query.alumnoId) params.set('alumnoId', query.alumnoId)
  if (query.periodo) params.set('periodo', query.periodo)
  if (query.estado) params.set('estado', query.estado)

  return apiGet<PaginatedResponse<Cuota>>(`/cuotas?${params}`, signal)
}

// GET /cuotas/:id
export async function getCuota(
  id: string,
  signal?: AbortSignal,
): Promise<Cuota> {
  const response = await apiGet<ItemResponse<Cuota>>(
    `/cuotas/${encodeURIComponent(id)}`,
    signal,
  )
  return response.data
}

// PUT /cuotas/:id
export async function updateCuota(
  id: string,
  datos: ActualizarCuotaDTO,
  signal?: AbortSignal,
): Promise<Cuota> {
  const response = await apiRequest<ItemResponse<Cuota>>(
    `/cuotas/${encodeURIComponent(id)}`,
    { method: 'PUT', body: datos, signal },
  )
  return response.data
}

// POST /cuotas
export async function crearCuota(
  datos: CrearCuotaDTO,
  signal?: AbortSignal,
): Promise<Cuota> {
  const response = await apiRequest<ItemResponse<Cuota>>('/cuotas', {
    method: 'POST',
    body: datos,
    signal,
    headers: authHeaders(),
  })
  return response.data
}

// Cuotas del alumno logueado: primero obtiene su alumnoId desde /auth/me
// (el login no lo devuelve) y después pide sus cuotas, de la más nueva a la más vieja.
export async function getMisCuotas(signal?: AbortSignal): Promise<Cuota[]> {
  const session = loadSession()
  if (!session) throw new ApiError('No hay sesión iniciada', 401)

  const headers = { Authorization: `Bearer ${session.token}` }

  const me = await apiRequest<ItemResponse<{ alumnoId?: number }>>('/auth/me', {
    signal,
    headers,
  })
  const alumnoId = me.data.alumnoId
  if (alumnoId === undefined) return []

  const params = new URLSearchParams({
    page: '1',
    limit: '100',
    alumnoId: String(alumnoId),
    sortBy: 'fechaVencimiento',
    order: 'desc',
  })

  const response = await apiRequest<PaginatedResponse<Cuota>>(
    `/cuotas?${params}`,
    { signal, headers },
  )
  return response.data
}
