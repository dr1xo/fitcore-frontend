import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './api'
import { loadSession } from './session'
import { getUsuarios } from './usuarios'

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return { ...original, apiRequest: vi.fn() }
})

vi.mock('./session', () => ({
  loadSession: vi.fn(),
}))

const consulta = { page: 1, limit: 10, search: '', perfil: '' as const }

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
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

describe('getUsuarios', () => {
  it('pide la página ordenada por nombre y manda el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getUsuarios(consulta)

    expect(apiRequest).toHaveBeenCalledWith(
      '/usuarios?page=1&limit=10&sortBy=nombre&order=asc',
      {
        signal: undefined,
        headers: { Authorization: 'Bearer token-de-prueba' },
      },
    )
  })

  it('agrega la búsqueda y el perfil cuando tienen valor', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getUsuarios({
      ...consulta,
      search: 'pérez',
      perfil: 'Administración',
    })

    const url = vi.mocked(apiRequest).mock.calls[0][0]
    const params = new URLSearchParams(url.split('?')[1])
    expect(params.get('search')).toBe('pérez')
    expect(params.get('perfil')).toBe('Administración')
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(getUsuarios(consulta)).rejects.toMatchObject({ status: 401 })
    expect(apiRequest).not.toHaveBeenCalled()
  })
})
