import type { PerfilUsuario, Usuario } from '../models/usuario'
import type { PaginatedResponse } from '../types/api'
import { apiRequest, authHeaders } from './api'

export interface UsuariosQuery {
  page: number
  limit: number
  search: string // nombre o email, '' = sin búsqueda
  perfil: '' | PerfilUsuario // '' = todos
}

// GET /usuarios (solo Administración): ordenado por nombre.
export async function getUsuarios(
  query: UsuariosQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Usuario>> {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    sortBy: 'nombre',
    order: 'asc',
  })

  if (query.search) params.set('search', query.search)
  if (query.perfil) params.set('perfil', query.perfil)

  return apiRequest<PaginatedResponse<Usuario>>(`/usuarios?${params}`, {
    signal,
    headers: authHeaders(),
  })
}
