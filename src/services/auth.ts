import type { ItemResponse } from '../types/api'
import type { Usuario } from '../models/usuario'
import { ApiError, apiRequest, authHeaders } from './api'

// Respuesta de POST /auth/login y POST /auth/register (contrato de la API).
export interface Session {
  token: string
  usuario: Usuario
}

async function postSession(path: string, body: unknown): Promise<Session> {
  try {
    const response = await apiRequest<ItemResponse<Session>>(path, {
      method: 'POST',
      body,
    })
    return response.data
  } catch (error) {
    // Los errores del back (400, 401, 409) ya traen un mensaje para el usuario.
    if (error instanceof ApiError) throw error
    throw new Error('No se pudo conectar con el servidor.')
  }
}

// POST /auth/login
export function loginUser(email: string, password: string): Promise<Session> {
  return postSession('/auth/login', { email, password })
}

// POST /auth/register: crea un usuario con perfil Alumno y devuelve su sesión.
export function registerUser(
  nombre: string,
  email: string,
  password: string,
): Promise<Session> {
  return postSession('/auth/register', { nombre, email, password })
}

// POST /auth/forgot-password: ruta pública (sin token). Devuelve el mensaje de
// confirmación del back, que es el mismo exista o no el email.
export async function solicitarRecuperacion(email: string): Promise<string> {
  try {
    const response = await apiRequest<ItemResponse<{ mensaje: string }>>(
      '/auth/forgot-password',
      { method: 'POST', body: { email } },
    )
    return response.data.mensaje
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new Error('No se pudo conectar con el servidor.')
  }
}

// GET /auth/me: el usuario de la sesión, con el id de su perfil de alumno o profesor.
export interface MiPerfil extends Usuario {
  alumnoId?: number
  profesorId?: number
}

export async function getMiPerfil(signal?: AbortSignal): Promise<MiPerfil> {
  const response = await apiRequest<ItemResponse<MiPerfil>>('/auth/me', {
    signal,
    headers: authHeaders(),
  })
  return response.data
}

export interface ActualizarMiPerfilDTO {
  nombre: string
  email: string
  password?: string // opcional: si no se manda, no cambia
}

// PUT /auth/me: el usuario de la sesión modifica sus propios datos.
export async function actualizarMiPerfil(
  datos: ActualizarMiPerfilDTO,
): Promise<MiPerfil> {
  const response = await apiRequest<ItemResponse<MiPerfil>>('/auth/me', {
    method: 'PUT',
    body: datos,
    headers: authHeaders(),
  })
  return response.data
}
