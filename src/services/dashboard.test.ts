import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'
import { getDashboard } from './dashboard'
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
  vi.mocked(loadSession).mockReset()
  vi.mocked(loadSession).mockReturnValue({
    token: 'token-de-prueba',
    usuario: {
      id: 1,
      nombre: 'Ana Pérez',
      email: 'admin@fitcore.com',
      perfil: 'Administración',
      activo: true,
    },
  })
})

describe('getDashboard', () => {
  it('consulta GET /dashboard con el token y devuelve data', async () => {
    const controller = new AbortController()
    const payload = {
      perfil: 'Administración',
      fecha: '2026-11-30',
      diaSemana: 'lunes',
      resumen: {
        alumnosActivos: 27,
        clasesDelDia: 10,
        cuposOcupados: 294,
        cupoTotal: 510,
        cuotasVencidas: 24,
      },
      clasesDeHoy: [],
    }
    vi.mocked(apiRequest).mockResolvedValue({ data: payload })

    await expect(getDashboard(controller.signal)).resolves.toEqual(payload)

    expect(apiRequest).toHaveBeenCalledWith('/dashboard', {
      signal: controller.signal,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(getDashboard()).rejects.toMatchObject({ status: 401 })
    await expect(getDashboard()).rejects.toBeInstanceOf(ApiError)
    expect(apiRequest).not.toHaveBeenCalled()
  })
})
