import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'
import {
  actualizarPago,
  crearPago,
  eliminarPago,
  getPago,
  getPagos,
  type PagosQuery,
} from './pagos'
import { loadSession } from './session'

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()
  return { ...original, apiRequest: vi.fn() }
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

const consulta: PagosQuery = {
  page: 1,
  limit: 10,
  alumnoId: '',
  fecha: '',
  medioPago: '',
}

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
  vi.mocked(loadSession).mockReset()
  vi.mocked(loadSession).mockReturnValue(sesion)
})

describe('actualizarPago', () => {
  it('llama a PATCH con el medio y la fecha, el token y la señal', async () => {
    const corregido = { id: 7, medioPago: 'transferencia' }
    vi.mocked(apiRequest).mockResolvedValue({ data: corregido })
    const controller = new AbortController()

    await expect(
      actualizarPago(
        7,
        { medioPago: 'transferencia', fechaPago: '2026-11-28' },
        controller.signal,
      ),
    ).resolves.toEqual(corregido)

    expect(apiRequest).toHaveBeenCalledWith('/pagos/7', {
      method: 'PATCH',
      body: { medioPago: 'transferencia', fechaPago: '2026-11-28' },
      signal: controller.signal,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(
      actualizarPago(7, { medioPago: 'efectivo' }),
    ).rejects.toBeInstanceOf(ApiError)
    expect(apiRequest).not.toHaveBeenCalled()
  })
})

describe('getPagos', () => {
  it('pide el listado paginado ordenado por fechaPago descendente con token', async () => {
    const respuesta = {
      data: [],
      meta: { page: 2, limit: 20, total: 0, totalPages: 0 },
    }
    vi.mocked(apiRequest).mockResolvedValue(respuesta)

    await expect(getPagos({ ...consulta, page: 2, limit: 20 })).resolves.toBe(
      respuesta,
    )

    expect(apiRequest).toHaveBeenCalledWith(
      '/pagos?page=2&limit=20&sortBy=fechaPago&order=desc',
      {
        signal: undefined,
        headers: { Authorization: 'Bearer token-de-prueba' },
      },
    )
  })

  it('envía solo los filtros que tienen valor', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getPagos({
      ...consulta,
      alumnoId: '7',
      fecha: '2026-11-05',
      medioPago: 'transferencia',
    })

    const url = vi.mocked(apiRequest).mock.calls[0][0]
    const params = new URLSearchParams(url.split('?')[1])

    expect(params.get('alumnoId')).toBe('7')
    expect(params.get('fecha')).toBe('2026-11-05')
    expect(params.get('medioPago')).toBe('transferencia')
  })

  it('envía la señal de cancelación', async () => {
    const controller = new AbortController()
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getPagos(consulta, controller.signal)

    expect(apiRequest).toHaveBeenCalledWith(
      '/pagos?page=1&limit=10&sortBy=fechaPago&order=desc',
      expect.objectContaining({ signal: controller.signal }),
    )
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(getPagos(consulta)).rejects.toMatchObject({ status: 401 })
    await expect(getPagos(consulta)).rejects.toBeInstanceOf(ApiError)
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('permite ordenar por fecha ascendente o descendente', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [], meta: {} })

    await getPagos({ ...consulta, order: 'asc' })

    expect(apiRequest).toHaveBeenCalledWith(
      '/pagos?page=1&limit=10&sortBy=fechaPago&order=asc',
      expect.any(Object),
    )
  })
})

describe('getPago', () => {
  it('pide el detalle por id mandando el token y la señal', async () => {
    const controller = new AbortController()
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 5 } })

    await expect(getPago('5', controller.signal)).resolves.toEqual({ id: 5 })

    expect(apiRequest).toHaveBeenCalledWith('/pagos/5', {
      signal: controller.signal,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(getPago('5')).rejects.toMatchObject({ status: 401 })
    expect(apiRequest).not.toHaveBeenCalled()
  })
})

describe('eliminarPago', () => {
  it('llama a DELETE /pagos/:id con el token', async () => {
    vi.mocked(apiRequest).mockResolvedValue(undefined)

    await eliminarPago(5)

    expect(apiRequest).toHaveBeenCalledWith('/pagos/5', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(eliminarPago(5)).rejects.toMatchObject({ status: 401 })
    expect(apiRequest).not.toHaveBeenCalled()
  })
})

describe('crearPago', () => {
  it('llama a POST /pagos con los datos y el token', async () => {
    const controller = new AbortController()
    const datos = {
      cuotaId: 1,
      monto: 25000,
      medioPago: 'efectivo' as const,
      fechaPago: '2026-11-30',
    }
    vi.mocked(apiRequest).mockResolvedValue({ data: { id: 93, ...datos } })

    await expect(crearPago(datos, controller.signal)).resolves.toEqual({
      id: 93,
      ...datos,
    })

    expect(apiRequest).toHaveBeenCalledWith('/pagos', {
      method: 'POST',
      body: datos,
      signal: controller.signal,
      headers: { Authorization: 'Bearer token-de-prueba' },
    })
  })

  it('sin sesión falla con 401 y no llama al back', async () => {
    vi.mocked(loadSession).mockReturnValue(null)

    await expect(
      crearPago({ cuotaId: 1, monto: 25000, medioPago: 'debito' }),
    ).rejects.toMatchObject({ status: 401 })
    expect(apiRequest).not.toHaveBeenCalled()
  })
})
