import type { MedioPago, Pago } from '../models/pago'
import type { PaginatedResponse } from '../types/api'
import { apiRequest, authHeaders } from './api'

export interface PagosQuery {
  page: number
  limit: number
  alumnoId: string // '' = todos
  fecha: string // AAAA-MM-DD, '' = todas
  medioPago: '' | MedioPago // '' = todos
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
    order: 'desc',
  })

  if (query.alumnoId) params.set('alumnoId', query.alumnoId)
  if (query.fecha) params.set('fecha', query.fecha)
  if (query.medioPago) params.set('medioPago', query.medioPago)

  return apiRequest<PaginatedResponse<Pago>>(`/pagos?${params}`, {
    signal,
    headers: authHeaders(),
  })
}
