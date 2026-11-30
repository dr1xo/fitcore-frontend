import type { PerfilUsuario, Usuario } from '../models/usuario'
import type { ItemResponse, PaginatedResponse } from '../types/api'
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

export interface ActualizarUsuarioDTO {
  nombre: string
  email: string
  perfil: PerfilUsuario
  activo: boolean
}

// GET /usuarios/:id
export async function getUsuario(
  id: string,
  signal?: AbortSignal,
): Promise<Usuario> {
  const response = await apiRequest<ItemResponse<Usuario>>(
    `/usuarios/${encodeURIComponent(id)}`,
    { signal, headers: authHeaders() },
  )

  return response.data
}

// PUT /usuarios/:id: password es opcional en el contrato y acá no se cambia.
export async function actualizarUsuario(
  id: number,
  datos: ActualizarUsuarioDTO,
): Promise<Usuario> {
  const response = await apiRequest<ItemResponse<Usuario>>(`/usuarios/${id}`, {
    method: 'PUT',
    body: datos,
    headers: authHeaders(),
  })

  return response.data
}

// PATCH /usuarios/:id/perfil: cambia solo el perfil (permisos) del usuario.
export async function cambiarPerfil(
  id: number,
  perfil: PerfilUsuario,
): Promise<Usuario> {
  const response = await apiRequest<ItemResponse<Usuario>>(
    `/usuarios/${id}/perfil`,
    {
      method: 'PATCH',
      body: { perfil },
      headers: authHeaders(),
    },
  )

  return response.data
}

export interface CrearUsuarioDTO {
  nombre: string
  email: string
  password: string
  perfil: PerfilUsuario
}

// POST /usuarios: alta de usuario (solo Administración). El back asigna activo: true.
export async function crearUsuario(datos: CrearUsuarioDTO): Promise<Usuario> {
  const response = await apiRequest<ItemResponse<Usuario>>('/usuarios', {
    method: 'POST',
    body: datos,
    headers: authHeaders(),
  })

  return response.data
}
