import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { autoTable } from 'jspdf-autotable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import { getUsuarios, type UsuariosQuery } from '../services/usuarios'
import { ExportarUsuariosButton } from './ExportarUsuariosButton'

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

vi.mock('../services/usuarios', () => ({
  getUsuarios: vi.fn(),
}))

const ana: Usuario = {
  id: 1,
  nombre: 'Ana Pérez',
  email: 'admin@fitcore.com',
  perfil: 'Administración',
  activo: true,
}

const sofia: Usuario = {
  id: 13,
  nombre: 'Sofía Rodríguez',
  email: 'sofia@mail.com',
  perfil: 'Alumno',
  activo: false,
}

const consultaBase: UsuariosQuery = {
  page: 2,
  limit: 10,
  search: 'gomez',
  perfil: 'Alumno',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockDoc.splitTextToSize.mockImplementation((text: string) => [text])
  mockDoc.getNumberOfPages.mockReturnValue(1)
})

describe('ExportarUsuariosButton', () => {
  it('deshabilita el botón cuando recibe disabled', () => {
    render(<ExportarUsuariosButton query={consultaBase} disabled />)

    expect(screen.getByRole('button', { name: 'Exportar PDF' })).toBeDisabled()
  })

  it('recorre todas las páginas con los filtros activos y descarga el PDF', async () => {
    const user = userEvent.setup()

    vi.mocked(getUsuarios)
      .mockResolvedValueOnce({
        data: [ana],
        meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [sofia],
        meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
      })

    render(<ExportarUsuariosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('PDF generado con 2 usuarios.'),
    ).toBeInTheDocument()

    expect(getUsuarios).toHaveBeenNthCalledWith(
      1,
      { ...consultaBase, page: 1, limit: 100 },
      expect.any(AbortSignal),
    )
    expect(getUsuarios).toHaveBeenNthCalledWith(
      2,
      { ...consultaBase, page: 2, limit: 100 },
      expect.any(AbortSignal),
    )

    expect(autoTable).toHaveBeenCalledTimes(1)
    const opcionesTabla = vi.mocked(autoTable).mock.calls[0][1]
    expect(opcionesTabla.head).toEqual([
      ['ID', 'Nombre', 'Email', 'Perfil', 'Estado'],
    ])
    expect(opcionesTabla.body).toEqual([
      [1, 'Ana Pérez', 'admin@fitcore.com', 'Administración', 'Activo'],
      [13, 'Sofía Rodríguez', 'sofia@mail.com', 'Alumno', 'Inactivo'],
    ])

    expect(mockDoc.splitTextToSize).toHaveBeenCalledWith(
      'Filtros: Búsqueda: gomez | Perfil: Alumno',
      269,
    )
    expect(mockDoc.save).toHaveBeenCalledWith(
      expect.stringMatching(/^FitCore-usuarios-\d{4}-\d{2}-\d{2}\.pdf$/),
    )
  })

  it('sin filtros lo indica en el reporte', async () => {
    const user = userEvent.setup()
    vi.mocked(getUsuarios).mockResolvedValue({
      data: [ana],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    })

    render(
      <ExportarUsuariosButton
        query={{ page: 1, limit: 10, search: '', perfil: '' }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('PDF generado con 1 usuarios.'),
    ).toBeInTheDocument()
    expect(mockDoc.splitTextToSize).toHaveBeenCalledWith(
      'Filtros: todos los usuarios',
      269,
    )
  })

  it('informa si no hay usuarios para exportar y no genera el PDF', async () => {
    const user = userEvent.setup()

    vi.mocked(getUsuarios).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    })

    render(<ExportarUsuariosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText(
        'No hay usuarios para exportar con esos filtros.',
      ),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
    expect(autoTable).not.toHaveBeenCalled()
  })

  it('muestra el mensaje de ApiError si falla la consulta', async () => {
    const user = userEvent.setup()

    vi.mocked(getUsuarios).mockRejectedValue(
      new ApiError('No tenés permiso para realizar esta acción', 403),
    )

    render(<ExportarUsuariosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText('No tenés permiso para realizar esta acción'),
    ).toBeInTheDocument()
    expect(mockDoc.save).not.toHaveBeenCalled()
  })

  it('muestra un mensaje genérico si falla la conexión', async () => {
    const user = userEvent.setup()

    vi.mocked(getUsuarios).mockRejectedValue(new Error('Failed to fetch'))

    render(<ExportarUsuariosButton query={consultaBase} />)

    await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

    expect(
      await screen.findByText(
        'No se pudo generar el reporte. Intentá nuevamente.',
      ),
    ).toBeInTheDocument()
  })
})
