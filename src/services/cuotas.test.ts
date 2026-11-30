import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiGet, apiRequest } from './api'
import { getCuota, updateCuota } from './cuotas'

vi.mock('./api', () => ({
  apiGet: vi.fn(),
  apiRequest: vi.fn(),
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
