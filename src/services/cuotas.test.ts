import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiGet, apiRequest, authHeaders } from './api'
import { crearCuota, getCuota, updateCuota } from './cuotas'

vi.mock('./api', () => ({
  apiGet: vi.fn(),
  apiRequest: vi.fn(),
  authHeaders: vi.fn(),
}))

describe('servicio de cuotas', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('getCuota consulta GET /cuotas/:id y devuelve data', async () => {
    const cuota = { id: 1, monto: 25000 }
    vi.mocked(apiGet).mockResolvedValue({ data: cuota })

    const controller = new AbortController()
    await expect(getCuota('1', controller.signal)).resolves.toEqual(cuota)

    expect(apiGet).toHaveBeenCalledWith('/cuotas/1', controller.signal)
  })

  it('updateCuota llama a PUT /cuotas/:id con monto y fechaVencimiento', async () => {
    const datos = { monto: 32000.5, fechaVencimiento: '2026-12-15' }
    const actualizada = { id: 1, ...datos }
    vi.mocked(apiRequest).mockResolvedValue({ data: actualizada })

    it('crearCuota llama a POST /cuotas con el body del contrato y el token', async () => {
    const datos = {
      alumnoId: 15,
      periodo: '2026-11',
      monto: 25000,
      fechaVencimiento: '2026-11-10',
    }
    const creada = { id: 200, ...datos }
    vi.mocked(authHeaders).mockReturnValue({ Authorization: 'Bearer abc' })
    vi.mocked(apiRequest).mockResolvedValue({ data: creada })

    const controller = new AbortController()
    await expect(crearCuota(datos, controller.signal)).resolves.toEqual(creada)

    expect(apiRequest).toHaveBeenCalledWith('/cuotas', {
      method: 'POST',
      body: datos,
      signal: controller.signal,
      headers: { Authorization: 'Bearer abc' },
    })
  })

    const controller = new AbortController()
    await expect(updateCuota('1', datos, controller.signal)).resolves.toEqual(
      actualizada,
    )

    expect(apiRequest).toHaveBeenCalledWith('/cuotas/1', {
      method: 'PUT',
      body: datos,
      signal: controller.signal,
    })
  })
})
