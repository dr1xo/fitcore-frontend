import type { DashboardData } from '../models/dashboard'
import type { ItemResponse } from '../types/api'
import { apiRequest, authHeaders } from './api'

// GET /dashboard (autenticado): devuelve estadísticas y clases de hoy según el perfil.
export async function getDashboard(
  signal?: AbortSignal,
): Promise<DashboardData> {
  const response = await apiRequest<ItemResponse<DashboardData>>('/dashboard', {
    signal,
    headers: authHeaders(),
  })

  return response.data
}
