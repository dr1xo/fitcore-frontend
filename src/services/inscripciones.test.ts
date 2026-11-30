import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, apiRequestConEstado, ApiError } from './api'
import {
  cancelarInscripcion,
  crearInscripcion,
  getInscripcion,
  getInscripciones,
  inscribirse,
} from './inscripciones'
import { loadSession } from './session'

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return { ...original, apiRequest: vi.fn(), apiRequestConEstado: vi.fn() }
})

vi.mock('./session', () => ({
  loadSession: vi.fn(),
}))

const sesion = {
  token: 'token-de-prueba',
  usuario: {
    id: 1,
    nombre: 'Ana Pérez',
    email: 'admin@fitcore.com',
    perfil: 'Administración' as const,
    activo: true,
  },
}

const consulta = { page: 2, limit: 20, alumnoId: '', claseId: '', fecha: '' }

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
  vi.mocked(loadSession).mockReset()
  vi.mocked(loadSession).mockReturnValue(sesion)
})

describe('getInscripciones', () => {
  it('pide la página con las más recientes primero y manda el token', async () => {
    const respuesta = {
      data: [],
      meta: { page: 2, limit: 20, total: 0, totalPages: 0 },
    }
    vi.mocked(apiRequest).mockResolvedValue(respuesta)

    await expect(getInscripciones(consulta)).resolves.toBe(respuesta)

    expect(apiRequest).toHaveBeenCalledWith(
      '/inscripciones?page=2&limit=20&sortBy=fechaInscripcion&order=desc',
      {
        signal: undefined,
        headers: { Authorization: 'Bearer token-de-prueba' },
      },
    )
  })

  it('agrega solo los filtros que tienen valor', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getInscripciones({
      ...consulta,
      alumnoId: '7',
      claseId: '',
      fecha: '2026-10-01',
    })

    const url = vi.mocked(apiRequest).mock.calls[0][0]
    expect(url).toContain('alumnoId=7')
    expect(url).toContain('fecha=2026-10-01')
    expect(url).not.toContain('claseId')
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(getInscripciones(consulta)).rejects.toMatchObject({
      status: 401,
    })
    await expect(getInscripciones(consulta)).rejects.toBeInstanceOf(ApiError)
    expect(apiRequest).not.toHaveBeenCalled()
  })
})

describe('getInscripcion', () => {
  it('pide el detalle mandando el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 5 } })

    await expect(getInscripcion('5')).resolves.toEqual({ id: 5 })

    expect(apiRequest).toHaveBeenCalledWith('/inscripciones/5', {
      signal: undefined,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})

describe('inscribirse y cancelarInscripcion', () => {
  it('inscribirse llama a POST con alumnoId y claseId y el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 9 } })

    await expect(inscribirse(1, 4)).resolves.toEqual({ id: 9 })

    expect(apiRequest).toHaveBeenCalledWith('/inscripciones', {
      method: 'POST',
      body: { alumnoId: 1, claseId: 4 },
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('cancelarInscripcion llama a DELETE con el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue(undefined)

    await cancelarInscripcion(9)

    expect(apiRequest).toHaveBeenCalledWith('/inscripciones/9', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})

describe('crearInscripcion', () => {
  it('llama a POST con alumnoId, claseId y el token, y marca si fue nueva', async () => {
    vi.mocked(apiRequestConEstado).mockResolvedValue({
      status: 201,
      data: { data: { id: 9 } },
    })

    await expect(crearInscripcion(1, 4)).resolves.toEqual({
      inscripcion: { id: 9 },
      reactivada: false,
    })

    expect(apiRequestConEstado).toHaveBeenCalledWith('/inscripciones', {
      method: 'POST',
      body: { alumnoId: 1, claseId: 4 },
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('con 200 indica que se reactivó una inscripción cancelada', async () => {
    vi.mocked(apiRequestConEstado).mockResolvedValue({
      status: 200,
      data: { data: { id: 3 } },
    })

    await expect(crearInscripcion(1, 4)).resolves.toEqual({
      inscripcion: { id: 3 },
      reactivada: true,
    })
  })
})
