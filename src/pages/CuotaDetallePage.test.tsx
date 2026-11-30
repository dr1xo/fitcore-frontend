import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import { getCuota, updateCuota } from '../services/cuotas'
import type { Cuota } from '../types/cuota'
import { CuotaDetallePage } from './CuotaDetallePage'

vi.mock('../services/cuotas', () => ({
  getCuota: vi.fn(),
  updateCuota: vi.fn(),
}))

const cuotaImpaga: Cuota = {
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

const GUARDADO = 'Los datos de la cuota se guardaron correctamente'

function renderPage(ruta = '/cuotas/1') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/cuotas/:id" element={<CuotaDetallePage />} />
        <Route path="/gestion-cuotas/:id" element={<CuotaDetallePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CuotaDetallePage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getCuota).mockResolvedValue(cuotaImpaga)
  })

  it('muestra un indicador mientras carga la cuota', () => {
    vi.mocked(getCuota).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('carga la cuota con el ID de la URL', async () => {
    renderPage('/cuotas/1')

    await screen.findByLabelText(/^Monto/)

    expect(getCuota).toHaveBeenCalledWith('1', expect.any(AbortSignal))
  })

  it('muestra todos los datos de la cuota en modo ver', async () => {
    renderPage()

    expect(await screen.findByLabelText(/^Monto/)).toHaveValue(25000)
    expect(screen.getByLabelText(/^Fecha de vencimiento/)).toHaveValue(
      '2026-08-10',
    )
    expect(screen.getByLabelText(/^ID/)).toHaveValue('1')
    expect(screen.getByLabelText(/^Alumno/)).toHaveValue('Gómez, Lucía')
    expect(screen.getByLabelText(/^Período/)).toHaveValue('08/2026')
    expect(screen.getByLabelText(/^Estado/)).toHaveValue('Vencida')
    expect(screen.getByLabelText(/^Fecha de pago/)).toHaveValue('—')
    expect(screen.getByLabelText(/^Medio de pago/)).toHaveValue('—')

    expect(
      screen.getByRole('heading', { name: 'Cuota 08/2026' }),
    ).toBeVisible()

    expect(screen.getByLabelText(/^Monto/)).toBeDisabled()
    expect(screen.getByLabelText(/^Fecha de vencimiento/)).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeEnabled()
    expect(
      screen.queryByRole('button', { name: 'Guardar' }),
    ).not.toBeInTheDocument()
  })

  it('habilita solo los campos editables al presionar Editar', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    expect(screen.getByLabelText(/^Monto/)).toBeEnabled()
    expect(screen.getByLabelText(/^Fecha de vencimiento/)).toBeEnabled()

    // Los datos que no se editan por PUT permanecen deshabilitados.
    expect(screen.getByLabelText(/^ID/)).toBeDisabled()
    expect(screen.getByLabelText(/^Alumno/)).toBeDisabled()
    expect(screen.getByLabelText(/^Período/)).toBeDisabled()
    expect(screen.getByLabelText(/^Estado/)).toBeDisabled()
    expect(screen.getByLabelText(/^Fecha de pago/)).toBeDisabled()
    expect(screen.getByLabelText(/^Medio de pago/)).toBeDisabled()

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Editar' }),
    ).not.toBeInTheDocument()
  })

  it('descarta los cambios al cancelar', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    const monto = screen.getByLabelText(/^Monto/)
    await user.clear(monto)
    await user.type(monto, '35000')

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByLabelText(/^Monto/)).toHaveValue(25000)
    expect(screen.getByLabelText(/^Monto/)).toBeDisabled()
    expect(updateCuota).not.toHaveBeenCalled()
  })

  it('al guardar llama al PUT con monto y fechaVencimiento y vuelve a modo ver', async () => {
    const user = userEvent.setup()

    vi.mocked(updateCuota).mockResolvedValue({
      ...cuotaImpaga,
      monto: 32000.5,
      fechaVencimiento: '2026-12-15',
      estado: 'pendiente',
    })

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    const monto = screen.getByLabelText(/^Monto/)
    await user.clear(monto)
    await user.type(monto, '32000.5')

    fireEvent.change(screen.getByLabelText(/^Fecha de vencimiento/), {
      target: { value: '2026-12-15' },
    })

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(GUARDADO)).toBeInTheDocument()
    expect(updateCuota).toHaveBeenCalledWith('1', {
      monto: 32000.5,
      fechaVencimiento: '2026-12-15',
    })

    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Monto/)).toHaveValue(32000.5)
    expect(screen.getByLabelText(/^Monto/)).toBeDisabled()
    expect(screen.getByLabelText(/^Estado/)).toHaveValue('Pendiente')
  })

  it('no guarda si el monto está vacío o no es positivo', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/^Monto/))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Este campo es obligatorio')).toBeVisible()
    expect(updateCuota).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/^Monto/), '0')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('Ingresá un monto mayor a 0'),
    ).toBeVisible()
    expect(updateCuota).not.toHaveBeenCalled()
  })

  it('no guarda si el monto tiene más de dos decimales', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    const monto = screen.getByLabelText(/^Monto/)
    await user.clear(monto)
    await user.type(monto, '25000.123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('El monto puede tener hasta dos decimales'),
    ).toBeVisible()
    expect(updateCuota).not.toHaveBeenCalled()
  })

  it('deshabilita la edición y muestra los datos de pago cuando la cuota ya está pagada', async () => {
    vi.mocked(getCuota).mockResolvedValue(cuotaPagada)

    renderPage('/cuotas/2')

    expect(await screen.findByLabelText(/^Monto/)).toHaveValue(30000)
    expect(screen.getByLabelText(/^Fecha de pago/)).toHaveValue('03/08/2026')
    expect(screen.getByLabelText(/^Medio de pago/)).toHaveValue('Débito')
    expect(screen.getByRole('button', { name: 'Editar' })).toBeDisabled()
    expect(
      screen.getByText('Esta cuota ya está pagada y no puede modificarse.'),
    ).toBeVisible()
  })

  it('muestra el error del back al guardar y mantiene el modo editar', async () => {
    const user = userEvent.setup()

    vi.mocked(updateCuota).mockRejectedValue(
      new ApiError('No se puede modificar una cuota que ya está pagada', 409),
    )

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se puede modificar una cuota que ya está pagada',
    )
    expect(screen.getByLabelText(/^Monto/)).toBeEnabled()
  })

  it('muestra un mensaje propio si falla la conexión al guardar', async () => {
    const user = userEvent.setup()

    vi.mocked(updateCuota).mockRejectedValue(new Error('Failed to fetch'))

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo guardar la cuota.',
    )
  })

  it('muestra el mensaje del back si la cuota no existe', async () => {
    vi.mocked(getCuota).mockRejectedValue(
      new ApiError('Cuota no encontrada', 404),
    )

    renderPage('/cuotas/999')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cuota no encontrada',
    )
    expect(screen.queryByLabelText(/^Monto/)).not.toBeInTheDocument()
  })

  it('muestra un error si no se puede conectar al cargar', async () => {
    vi.mocked(getCuota).mockRejectedValue(new Error('Failed to fetch'))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
  })
})