import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './api'
import { actualizarMiPerfil, getMiPerfil } from './auth'
import { loadSession } from './session'

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return { ...original, apiRequest: vi.fn() }
})

vi.mock('./session', () => ({
  loadSession: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
  vi.mocked(loadSession).mockReturnValue({
    token: 'token-de-prueba',
    usuario: {
      id: 11,
      nombre: 'Lucía Gómez',
      email: 'lucia@mail.com',
      perfil: 'Alumno',
      activo: true,
    },
  })
})

describe('Mi perfil (/auth/me)', () => {
  it('getMiPerfil pide /auth/me con el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 11, alumnoId: 1 } })

    await expect(getMiPerfil()).resolves.toEqual({ id: 11, alumnoId: 1 })

    expect(apiRequest).toHaveBeenCalledWith('/auth/me', {
      signal: undefined,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('actualizarMiPerfil llama a PUT /auth/me con los datos y el token', async () => {
    const datos = {
      nombre: 'Lucía G.',
      email: 'lucia@mail.com',
      password: 'nueva1234',
    }
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 11, ...datos } })

    await actualizarMiPerfil(datos)

    expect(apiRequest).toHaveBeenCalledWith('/auth/me', {
      method: 'PUT',
      body: datos,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})
