import type { MedioPago, Pago } from '../models/pago'
import type { ItemResponse, PaginatedResponse } from '../types/api'
import { apiRequest, authHeaders } from './api'

export type PagosOrder = 'asc' | 'desc'

export interface PagosQuery {
  page: number
  limit: number
  alumnoId: string // '' = todos
  fecha: string // AAAA-MM-DD, '' = todas
  medioPago: '' | MedioPago // '' = todos
  order?: PagosOrder
}

// GET /pagos?page=1&limit=10&sortBy=fechaPago&order=desc&alumnoId=1&fecha=2026-11-05&medioPago=debito
export async function getPagos(
  query: PagosQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Pago>> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    sortBy: 'fechaPago',
    order: query.order ?? 'desc',
  })

  if (query.alumnoId) params.set('alumnoId', query.alumnoId)
  if (query.fecha) params.set('fecha', query.fecha)
  if (query.medioPago) params.set('medioPago', query.medioPago)

  return apiRequest<PaginatedResponse<Pago>>(`/pagos?${params}`, {
    signal,
    headers: authHeaders(),
  })
}

// GET /pagos/:id
export async function getPago(id: string, signal?: AbortSignal): Promise<Pago> {
  const response = await apiRequest<ItemResponse<Pago>>(
    `/pagos/${encodeURIComponent(id)}`,
    {
      signal,
      headers: authHeaders(),
    },
  )

  return response.data
}

// Solo se corrigen el medio y la fecha; el monto y la cuota no se modifican (contrato).
export interface ActualizarPagoDTO {
  medioPago?: MedioPago
  fechaPago?: string // AAAA-MM-DD
}

// PATCH /pagos/:id (solo Administración)
export async function actualizarPago(
  id: number,
  datos: ActualizarPagoDTO,
  signal?: AbortSignal,
): Promise<Pago> {
  const response = await apiRequest<ItemResponse<Pago>>(`/pagos/${id}`, {
    method: 'PATCH',
    body: datos,
    signal,
    headers: authHeaders(),
  })

  return response.data
}

// DELETE /pagos/:id (anula el pago y deja la cuota impaga nuevamente)
export async function eliminarPago(id: number): Promise<void> {
  await apiRequest<void>(`/pagos/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}

export interface CrearPagoDTO {
  cuotaId: number
  monto: number
  medioPago: MedioPago
  fechaPago?: string // AAAA-MM-DD, opcional (el back usa la fecha del día)
}

// POST /pagos (solo Administración)
export async function crearPago(
  datos: CrearPagoDTO,
  signal?: AbortSignal,
): Promise<Pago> {
  const response = await apiRequest<ItemResponse<Pago>>('/pagos', {
    method: 'POST',
    body: datos,
    signal,
    headers: authHeaders(),
  })

  return response.data
}
