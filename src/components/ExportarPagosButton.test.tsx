import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { autoTable } from 'jspdf-autotable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { getPagos, type PagosQuery } from '../services/pagos'
import { ExportarPagosButton } from './ExportarPagosButton'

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

vi.mock('../services/pagos', () => ({
  getPagos: vi.fn(),
}))

const pagoEfectivo: Pago = {
  id: 12,
  cuota: {
    id: 87,
    periodo: '2026-11',
    alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
  },
  fechaPago: '2026-11-05',
  monto: 30000,
  medioPago: 'efectivo',
  registradoPor: { id: 1, nombre: 'Ana Pérez' },
}

const pagoTransferencia: Pago = {
  id: 11,
  cuota: {
    id: 86,
    periodo: '2026-11',
    alumno: { id: 1, nombre: 'Lucía', apellido: 'Gómez' },
  },
  fechaPago: '2026-11-04',
  monto: 25000,
  medioPago: 'transferencia',
  registradoPor: { id: 1, nombre: 'Ana Pérez' },
}

const consultaBase: PagosQuery = {
  page: 2,
  limit: 10,
  alumnoId: '',
  fecha: '',
  medioPago: 'efectivo',
  order: 'desc',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockDoc.splitTextToSize.mockImplementation((text: string) => [text])
  mockDoc.getNumberOfPages.mockReturnValue(1)
})

describe('ExportarPagosButton', () => {
  it('deshabilita el botón cuando recibe disabled', () => {
    render(<ExportarPagosButton query={consultaBase} disabled />)

    expect(
      screen.getByRole('button', { name: 'Exportar PDF' }),
    ).toBeDisabled()
  })

  it('recorre todas las páginas con los filtros activos y descarga el PDF para Administración', async () => {
    const user = userEvent.setup()

    vi.mocked(getPagos)
      .mockResolvedValueOnce({
        data: [pagoEfectivo],
        meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [pagoTransferencia],
        meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
      })

    render(<ExportarPagosButton query={consultaBase} esAdmin />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('PDF generado con 2 pagos.'),
    ).toBeInTheDocument()

    expect(getPagos).toHaveBeenNthCalledWith(
      1,
      { ...consultaBase, page: 1, limit: 100 },
      expect.any(AbortSignal),
    )
    expect(getPagos).toHaveBeenNthCalledWith(
      2,
      { ...consultaBase, page: 2, limit: 100 },
      expect.any(AbortSignal),
    )

    expect(autoTable).toHaveBeenCalledTimes(1)
    const opcionesTabla = vi.mocked(autoTable).mock.calls[0][1]
    expect(opcionesTabla.head).toEqual([
      [
        'ID',
        'Alumno',
        'Período',
        'Fecha de pago',
        'Monto',
        'Medio de pago',
        'Registrado por',
      ],
    ])
    expect(opcionesTabla.body).toEqual([
      [
        12,
        'Fernández, Martín',
        '11/2026',
        '05/11/2026',
        expect.stringMatching(/30\.000,00/),
        'Efectivo',
        'Ana Pérez',
      ],
      [
        11,
        'Gómez, Lucía',
        '11/2026',
        '04/11/2026',
        expect.stringMatching(/25\.000,00/),
        'Transferencia',
        'Ana Pérez',
      ],
    ])

    expect(mockDoc.save).toHaveBeenCalledWith(
      expect.stringMatching(/^FitCore-pagos-\d{4}-\d{2}-\d{2}\.pdf$/),
    )
  })

  it('para el perfil Alumno omite alumnoId en la consulta y exporta solo sus columnas', async () => {
    const user = userEvent.setup()

    vi.mocked(getPagos).mockResolvedValue({
      data: [pagoTransferencia],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    })

    render(
      <ExportarPagosButton
        query={{ ...consultaBase, alumnoId: '99' }}
        esAdmin={false}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('PDF generado con 1 pago.'),
    ).toBeInTheDocument()

    expect(getPagos).toHaveBeenCalledWith(
      { ...consultaBase, alumnoId: '', page: 1, limit: 100 },
      expect.any(AbortSignal),
    )

    const opcionesTabla = vi.mocked(autoTable).mock.calls[0][1]
    expect(opcionesTabla.head).toEqual([
      ['ID', 'Período', 'Fecha de pago', 'Monto', 'Medio de pago'],
    ])
    expect(opcionesTabla.body).toEqual([
      [
        11,
        '11/2026',
        '04/11/2026',
        expect.stringMatching(/25\.000,00/),
        'Transferencia',
      ],
    ])
  })

  it('informa si no hay pagos para exportar y no genera el PDF', async () => {
    const user = userEvent.setup()

    vi.mocked(getPagos).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    })

    render(<ExportarPagosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('No hay pagos para exportar con esos filtros.'),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
    expect(autoTable).not.toHaveBeenCalled()
  })

  it('muestra el mensaje de ApiError si falla la consulta', async () => {
    const user = userEvent.setup()

    vi.mocked(getPagos).mockRejectedValue(
      new ApiError('No tenés permiso para realizar esta acción', 403),
    )

    render(<ExportarPagosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('No tenés permiso para realizar esta acción'),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
  })

  it('muestra un mensaje genérico si falla la conexión', async () => {
    const user = userEvent.setup()

    vi.mocked(getPagos).mockRejectedValue(new Error('Failed to fetch'))

    render(<ExportarPagosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText(
        'No se pudo generar el reporte. Intentá nuevamente.',
      ),
    ).toBeInTheDocument()
  })
})