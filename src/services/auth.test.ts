import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'
import { actualizarMiPerfil, getMiPerfil, solicitarRecuperacion } from './auth'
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

describe('solicitarRecuperacion (/auth/forgot-password)', () => {
  it('manda el email sin token y devuelve el mensaje del back', async () => {
    const mensaje =
      'Si el email está registrado, vas a recibir las instrucciones para recuperar la contraseña.'
    vi.mocked(apiRequest).mockResolvedValue({ data: { mensaje } })

    await expect(solicitarRecuperacion('lucia@mail.com')).resolves.toBe(mensaje)

    expect(apiRequest).toHaveBeenCalledWith('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'lucia@mail.com' },
    })
  })

  it('deja pasar los errores del back y traduce la falta de conexión', async () => {
    vi.mocked(apiRequest).mockRejectedValueOnce(
      new ApiError('email no tiene un formato válido', 400),
    )
    await expect(solicitarRecuperacion('x')).rejects.toMatchObject({
      status: 400,
    })

    vi.mocked(apiRequest).mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    )
    await expect(solicitarRecuperacion('x@mail.com')).rejects.toThrow(
      'No se pudo conectar con el servidor.',
    )
  })
})
