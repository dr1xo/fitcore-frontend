import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { autoTable } from 'jspdf-autotable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import { getCuotas, type CuotasQuery } from '../services/cuotas'
import type { Cuota } from '../types/cuota'
import { ExportarCuotasButton } from './ExportarCuotasButton'

const mockDoc = {
  setProperties: vi.fn(),
  setFont: vi.fn(),
  setFontSize: vi.fn(),
  setTextColor: vi.fn(),
  text: vi.fn(),
  splitTextToSize: vi.fn((text: string) => [text]),
  getNumberOfPages: vi.fn(() => 1),
  setPage: vi.fn(),
  save: vi.fn(),
  internal: {
    pageSize: {
      getHeight: () => 210,
    },
  },
}

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(function () {
    return mockDoc
  }),
}))

vi.mock('jspdf-autotable', () => ({
  autoTable: vi.fn(),
}))

vi.mock('../services/cuotas', () => ({
  getCuotas: vi.fn(),
}))

const cuotaVencida: Cuota = {
  id: 1,
  alumno: { id: 1, nombre: 'Lucía', apellido: 'Gómez' },
  periodo: '2026-08',
  monto: 25000,
  fechaVencimiento: '2026-08-10',
  estado: 'vencida',
  pago: null,
}

const cuotaPagada: Cuota = {
  id: 2,
  alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
  periodo: '2026-08',
  monto: 30000,
  fechaVencimiento: '2026-08-10',
  estado: 'pagada',
  pago: {
    id: 1,
    fechaPago: '2026-08-03',
    medioPago: 'debito',
  },
}

const consultaBase: CuotasQuery = {
  page: 2,
  limit: 10,
  alumnoId: '',
  periodo: '2026-08',
  estado: '',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockDoc.splitTextToSize.mockImplementation((text: string) => [text])
  mockDoc.getNumberOfPages.mockReturnValue(1)
})

describe('ExportarCuotasButton', () => {
  it('deshabilita el botón cuando recibe disabled', () => {
    render(<ExportarCuotasButton query={consultaBase} disabled />)

    expect(
      screen.getByRole('button', { name: 'Exportar PDF' }),
    ).toBeDisabled()
  })

  it('recorre todas las páginas con los filtros activos y descarga el PDF', async () => {
    const user = userEvent.setup()

    vi.mocked(getCuotas)
      .mockResolvedValueOnce({
        data: [cuotaVencida],
        meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [cuotaPagada],
        meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
      })

    render(<ExportarCuotasButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('PDF generado con 2 cuotas.'),
    ).toBeInTheDocument()

    expect(getCuotas).toHaveBeenNthCalledWith(
      1,
      { ...consultaBase, page: 1, limit: 100 },
      expect.any(AbortSignal),
    )
    expect(getCuotas).toHaveBeenNthCalledWith(
      2,
      { ...consultaBase, page: 2, limit: 100 },
      expect.any(AbortSignal),
    )

    expect(autoTable).toHaveBeenCalledTimes(1)
    const opcionesTabla = vi.mocked(autoTable).mock.calls[0][1]
    expect(opcionesTabla.body).toHaveLength(2)
    expect(opcionesTabla.body?.[0]).toEqual([
      1,
      'Gómez, Lucía',
      '08/2026',
      expect.stringMatching(/25\.000,00/),
      '10/08/2026',
      'Vencida',
      '—',
      '—',
    ])
    expect(opcionesTabla.body?.[1]).toEqual([
      2,
      'Fernández, Martín',
      '08/2026',
      expect.stringMatching(/30\.000,00/),
      '10/08/2026',
      'Pagada',
      '03/08/2026',
      'Débito',
    ])

    expect(mockDoc.save).toHaveBeenCalledWith(
      expect.stringMatching(/^FitCore-cuotas-\d{4}-\d{2}-\d{2}\.pdf$/),
    )
  })

  it('informa si no hay cuotas para exportar y no genera el PDF', async () => {
    const user = userEvent.setup()

    vi.mocked(getCuotas).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    })

    render(<ExportarCuotasButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('No hay cuotas para exportar con esos filtros.'),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
    expect(autoTable).not.toHaveBeenCalled()
  })

  it('muestra el mensaje de ApiError si falla la consulta', async () => {
    const user = userEvent.setup()

    vi.mocked(getCuotas).mockRejectedValue(
      new ApiError('No se pudieron obtener las cuotas', 500),
    )

    render(<ExportarCuotasButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('No se pudieron obtener las cuotas'),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
  })

  it('muestra un mensaje genérico si falla la conexión', async () => {
    const user = userEvent.setup()

    vi.mocked(getCuotas).mockRejectedValue(new Error('Failed to fetch'))

    render(<ExportarCuotasButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText(
        'No se pudo generar el reporte. Intentá nuevamente.',
      ),
    ).toBeInTheDocument()
  })
})