import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './api'
import { loadSession } from './session'
import {
  actualizarUsuario,
  cambiarPerfil,
  crearUsuario,
  getUsuario,
  getUsuarios,
} from './usuarios'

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

describe('getUsuario', () => {
  it('pide el detalle por id mandando el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 13 } })

    await expect(getUsuario('13')).resolves.toEqual({ id: 13 })

    expect(apiRequest).toHaveBeenCalledWith('/usuarios/13', {
      signal: undefined,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})

describe('actualizarUsuario', () => {
  it('llama a PUT con los datos y el token', async () => {
    const datos = {
      nombre: 'Lucía Gómez',
      email: 'lucia@mail.com',
      perfil: 'Alumno' as const,
      activo: false,
    }
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 11, ...datos } })

    await expect(actualizarUsuario(11, datos)).resolves.toEqual({
      id: 11,
      ...datos,
    })

    expect(apiRequest).toHaveBeenCalledWith('/usuarios/11', {
      method: 'PUT',
      body: datos,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})

describe('cambiarPerfil', () => {
  it('llama a PATCH /usuarios/:id/perfil con el perfil y el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      data: { id: 11, perfil: 'Profesor' },
    })

    await expect(cambiarPerfil(11, 'Profesor')).resolves.toEqual({
      id: 11,
      perfil: 'Profesor',
    })

    expect(apiRequest).toHaveBeenCalledWith('/usuarios/11/perfil', {
      method: 'PATCH',
      body: { perfil: 'Profesor' },
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})

describe('crearUsuario', () => {
  it('llama a POST /usuarios con los datos y el token', async () => {
    const datos = {
      nombre: 'Juan Gómez',
      email: 'juan@mail.com',
      password: 'clave1234',
      perfil: 'Profesor' as const,
    }
    vi.mocked(apiRequest).mockResolvedValue({
      data: {
        id: 131,
        nombre: 'Juan Gómez',
        email: 'juan@mail.com',
        perfil: 'Profesor',
        activo: true,
      },
    })

    await expect(crearUsuario(datos)).resolves.toMatchObject({ id: 131 })

    expect(apiRequest).toHaveBeenCalledWith('/usuarios', {
      method: 'POST',
      body: datos,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })
})
