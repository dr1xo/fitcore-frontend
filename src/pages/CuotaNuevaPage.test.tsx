import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { crearCuota } from '../services/cuotas'
import type { Alumno } from '../types/alumno'
import type { Cuota } from '../types/cuota'
import { CuotaNuevaPage } from './CuotaNuevaPage'

vi.mock('../services/alumnos', () => ({ getAlumnos: vi.fn() }))
vi.mock('../services/cuotas', () => ({ crearCuota: vi.fn() }))

const lucia: Alumno = {
    id: 15,
    usuarioId: 20,
    dni: '40111222',
    nombre: 'Lucía',
    apellido: 'Gómez',
    email: 'lucia@mail.com',
    telefono: '3511234567',
    fechaAlta: '2026-03-01',
    estado: 'activo',
}

const cuotaCreada: Cuota = {
    id: 200,
    alumno: { id: 15, nombre: 'Lucía', apellido: 'Gómez' },
    periodo: '2026-12',
    monto: 25000,
    fechaVencimiento: '2026-12-10',
    estado: 'pendiente',
    pago: null,
}

function DetallePrueba() {
    const { id } = useParams()
    return <h1>Detalle de la cuota {id}</h1>
}

function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/gestion-cuotas/nueva']}>
            <Routes>
                <Route path="/gestion-cuotas/nueva" element={<CuotaNuevaPage />} />
                <Route path="/gestion-cuotas" element={<h1>Listado de cuotas</h1>} />
                <Route path="/gestion-cuotas/:id" element={<DetallePrueba />} />
            </Routes>
        </MemoryRouter>,
    )
}

// Los inputs month/date se completan con fireEvent (userEvent no los escribe bien en jsdom).
async function completar({
    alumnoId = '15',
    periodo = '2026-12',
    monto = '25000',
    fecha = '2026-12-10',
} = {}) {
    const user = userEvent.setup()
    const alumno = await screen.findByLabelText(/^Alumno/)
    if (alumnoId) await user.selectOptions(alumno, alumnoId)
    if (periodo)
        fireEvent.change(screen.getByLabelText(/^Período/), {
            target: { value: periodo },
        })
    if (monto) await user.type(screen.getByLabelText(/^Monto/), monto)
    if (fecha)
        fireEvent.change(screen.getByLabelText(/^Fecha de vencimiento/), {
            target: { value: fecha },
        })
    await user.click(screen.getByRole('button', { name: 'Crear cuota' }))
    return user
}

beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getAlumnos).mockResolvedValue({
        data: [lucia],
        meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    })
})

describe('CuotaNuevaPage', () => {
    it('muestra los mensajes de los campos obligatorios y no llama al back', async () => {
        renderPage()

        await completar({ alumnoId: '', periodo: '', monto: '', fecha: '' })

        // Se buscan por role="alert" porque "Seleccioná un alumno" también es el
        // placeholder del select y getByText encontraría dos elementos.
        const errores = screen.getAllByRole('alert').map((e) => e.textContent)
        expect(errores).toEqual([
            'Seleccioná un alumno',
            'Ingresá el período',
            'Ingresá el monto',
            'Ingresá la fecha de vencimiento',
        ])
        expect(crearCuota).not.toHaveBeenCalled()
    })

    it('valida que el monto sea mayor a 0 y tenga hasta dos decimales', async () => {
        renderPage()

        const user = await completar({ monto: '0' })
        expect(screen.getByText('Ingresá un monto mayor a 0')).toBeVisible()

        const monto = screen.getByLabelText(/^Monto/)
        await user.clear(monto)
        await user.type(monto, '100.123')
        await user.click(screen.getByRole('button', { name: 'Crear cuota' }))
        expect(
            screen.getByText('El monto puede tener hasta dos decimales'),
        ).toBeVisible()

        expect(crearCuota).not.toHaveBeenCalled()
    })

    it('llama al POST con el body del contrato y muestra la confirmación', async () => {
        vi.mocked(crearCuota).mockResolvedValue(cuotaCreada)
        renderPage()

        const user = await completar()

        expect(crearCuota).toHaveBeenCalledWith(
            {
                alumnoId: 15,
                periodo: '2026-12',
                monto: 25000,
                fechaVencimiento: '2026-12-10',
            },
            expect.any(AbortSignal),
        )
        expect(
            await screen.findByText(/Se creó la cuota de Gómez, Lucía/),
        ).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Ver cuota' }))
        expect(
            screen.getByRole('heading', { name: 'Detalle de la cuota 200' }),
        ).toBeInTheDocument()
    })

    it('muestra el 409 del back y conserva lo cargado', async () => {
        vi.mocked(crearCuota).mockRejectedValue(
            new ApiError('El alumno ya tiene una cuota para ese período', 409),
        )
        renderPage()

        await completar()

        expect(
            await screen.findByText('El alumno ya tiene una cuota para ese período'),
        ).toBeInTheDocument()
        expect(screen.getByLabelText(/^Alumno/)).toHaveValue('15')
        expect(screen.getByLabelText(/^Monto/)).toHaveValue(25000)
    })

    it('muestra un mensaje genérico si falla la conexión', async () => {
        vi.mocked(crearCuota).mockRejectedValue(new Error('Failed to fetch'))
        renderPage()

        await completar()

        expect(
            await screen.findByText('No se pudo crear la cuota. Intentá nuevamente.'),
        ).toBeInTheDocument()
    })

    it('"Crear otra cuota" limpia el formulario', async () => {
        vi.mocked(crearCuota).mockResolvedValue(cuotaCreada)
        renderPage()

        const user = await completar()
        await user.click(
            await screen.findByRole('button', { name: 'Crear otra cuota' }),
        )

        expect(screen.getByLabelText(/^Alumno/)).toHaveValue('')
        expect(screen.getByLabelText(/^Monto/)).toHaveValue(null)
    })

    it('Cancelar vuelve al listado sin crear nada', async () => {
        const user = userEvent.setup()
        renderPage()

        await screen.findByLabelText(/^Alumno/)
        await user.click(screen.getByRole('button', { name: 'Cancelar' }))

        expect(
            screen.getByRole('heading', { name: 'Listado de cuotas' }),
        ).toBeInTheDocument()
        expect(crearCuota).not.toHaveBeenCalled()
    })

    it('permite reintentar si falla la carga de alumnos', async () => {
        const user = userEvent.setup()
        vi.mocked(getAlumnos).mockRejectedValueOnce(new Error('Failed to fetch'))
        renderPage()

        expect(
            await screen.findByText(
                'No se pudieron cargar los alumnos. Intentá nuevamente.',
            ),
        ).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Reintentar' }))

        expect(await screen.findByLabelText(/^Alumno/)).toBeEnabled()
    })
})