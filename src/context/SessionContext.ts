import { createContext } from 'react'
import type { Usuario } from '../models/usuario'

export interface SessionContextValue {
  usuario: Usuario | null
  token: string | null
  login: (email: string, password: string) => Promise<void>
  register: (nombre: string, email: string, password: string) => Promise<void>
  logout: () => void
  // Actualiza los datos guardados del usuario (por ejemplo, después de editar su perfil).
  actualizarUsuario: (usuario: Usuario) => void
}

export const SessionContext = createContext<SessionContextValue | null>(null)
