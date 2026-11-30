import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { autoTable } from 'jspdf-autotable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAlumnos, type AlumnosQuery } from '../services/alumnos'
import { ApiError } from '../services/api'
import type { Alumno } from '../types/alumno'
import { ExportarAlumnosButton } from './ExportarAlumnosButton'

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

vi.mock('../services/alumnos', () => ({
    getAlumnos: vi.fn(),
}))

const lucia: Alumno = {
    id: 1,
    usuarioId: 13,
    dni: '40111222',
    nombre: 'Lucía',
    apellido: 'Gómez',
    email: 'lucia@mail.com',
    telefono: '3511234567',
    fechaAlta: '2026-03-01',
    estado: 'activo',
}

const martin: Alumno = {
    id: 2,
    usuarioId: 14,
    dni: '38999888',
    nombre: 'Martín',
    apellido: 'Fernández',
    email: 'martin@mail.com',
    telefono: '3517654321',
    fechaAlta: '2026-04-15',
    estado: 'baja',
}

const consultaBase: AlumnosQuery = {
    page: 2,
    limit: 10,
    search: 'gomez',
    estado: 'activo',
}

beforeEach(() => {
    vi.clearAllMocks()
    mockDoc.splitTextToSize.mockImplementation((text: string) => [text])
    mockDoc.getNumberOfPages.mockReturnValue(1)
})

describe('ExportarAlumnosButton', () => {
    it('deshabilita el botón cuando recibe disabled', () => {
        render(<ExportarAlumnosButton query={consultaBase} disabled />)

        expect(screen.getByRole('button', { name: 'Exportar PDF' })).toBeDisabled()
    })

    it('recorre todas las páginas con los filtros activos y descarga el PDF', async () => {
        const user = userEvent.setup()

        vi.mocked(getAlumnos)
            .mockResolvedValueOnce({
                data: [lucia],
                meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
            })
            .mockResolvedValueOnce({
                data: [martin],
                meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
            })

        render(<ExportarAlumnosButton query={consultaBase} />)

        await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

        expect(
            await screen.findByText('PDF generado con 2 alumnos.'),
        ).toBeInTheDocument()

        expect(getAlumnos).toHaveBeenNthCalledWith(
            1,
            { ...consultaBase, page: 1, limit: 100 },
            expect.any(AbortSignal),
        )
        expect(getAlumnos).toHaveBeenNthCalledWith(
            2,
            { ...consultaBase, page: 2, limit: 100 },
            expect.any(AbortSignal),
        )

        expect(autoTable).toHaveBeenCalledTimes(1)
        const opcionesTabla = vi.mocked(autoTable).mock.calls[0][1]
        expect(opcionesTabla.head).toEqual([
            [
                'ID',
                'DNI',
                'Apellido',
                'Nombre',
                'Email',
                'Teléfono',
                'Fecha de alta',
                'Estado',
            ],
        ])
        expect(opcionesTabla.body).toEqual([
            [
                1,
                '40111222',
                'Gómez',
                'Lucía',
                'lucia@mail.com',
                '3511234567',
                '01/03/2026',
                'Activo',
            ],
            [
                2,
                '38999888',
                'Fernández',
                'Martín',
                'martin@mail.com',
                '3517654321',
                '15/04/2026',
                'Baja',
            ],
        ])

        expect(mockDoc.splitTextToSize).toHaveBeenCalledWith(
            'Filtros: Búsqueda: gomez | Estado: Activo',
            269,
        )
        expect(mockDoc.save).toHaveBeenCalledWith(
            expect.stringMatching(/^FitCore-alumnos-\d{4}-\d{2}-\d{2}\.pdf$/),
        )
    })

    it('sin filtros lo indica en el reporte', async () => {
        const user = userEvent.setup()
        vi.mocked(getAlumnos).mockResolvedValue({
            data: [lucia],
            meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
        })

        render(
            <ExportarAlumnosButton
                query={{ page: 1, limit: 10, search: '', estado: '' }}
            />,
        )

        await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

        expect(
            await screen.findByText('PDF generado con 1 alumnos.'),
        ).toBeInTheDocument()
        expect(mockDoc.splitTextToSize).toHaveBeenCalledWith(
            'Filtros: todos los alumnos',
            269,
        )
    })

    it('informa si no hay alumnos para exportar y no genera el PDF', async () => {
        const user = userEvent.setup()

        vi.mocked(getAlumnos).mockResolvedValue({
            data: [],
            meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
        })

        render(<ExportarAlumnosButton query={consultaBase} />)

        await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

        expect(
            await screen.findByText('No hay alumnos para exportar con esos filtros.'),
        ).toBeInTheDocument()
        expect(mockDoc.save).not.toHaveBeenCalled()
        expect(autoTable).not.toHaveBeenCalled()
    })

    it('muestra el mensaje de ApiError si falla la consulta', async () => {
        const user = userEvent.setup()

        vi.mocked(getAlumnos).mockRejectedValue(
            new ApiError('No tenés permiso para realizar esta acción', 403),
        )

        render(<ExportarAlumnosButton query={consultaBase} />)

        await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

        expect(
            await screen.findByText('No tenés permiso para realizar esta acción'),
        ).toBeInTheDocument()
        expect(mockDoc.save).not.toHaveBeenCalled()
    })

    it('muestra un mensaje genérico si falla la conexión', async () => {
        const user = userEvent.setup()

        vi.mocked(getAlumnos).mockRejectedValue(new Error('Failed to fetch'))

        render(<ExportarAlumnosButton query={consultaBase} />)

        await user.click(screen.getByRole('button', { name: 'Exportar PDF' }))

        expect(
            await screen.findByText(
                'No se pudo generar el reporte. Intentá nuevamente.',
            ),
        ).toBeInTheDocument()
    })
})