import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { actualizarPago, eliminarPago, getPago } from '../services/pagos'
import { formatMoney } from '../utils/format'
import { PagoDetallePage } from './PagoDetallePage'
import { useProfile } from '../hooks/useProfile'

vi.mock('../hooks/useProfile', () => ({
  useProfile: vi.fn(),
}))

vi.mock('../services/pagos', () => ({
  getPago: vi.fn(),
  eliminarPago: vi.fn(),
  actualizarPago: vi.fn(),
}))

const pago: Pago = {
  id: 1,
  cuota: {
    id: 2,
    periodo: '2026-08',
    alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
  },
  fechaPago: '2026-08-03',
  monto: 30000,
  medioPago: 'debito',
  registradoPor: { id: 1, nombre: 'Ana Pérez' },
}

function renderPage(ruta = '/pagos/1') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/pagos/:id" element={<PagoDetallePage />} />
        <Route path="/pagos" element={<h1>Listado de pagos</h1>} />
        <Route path="/gestion-cuotas/:id" element={<h1>Detalle de cuota</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PagoDetallePage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getPago).mockResolvedValue(pago)
    vi.mocked(useProfile).mockReturnValue({ profile: 'administracion' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('muestra un indicador mientras carga el pago', () => {
    vi.mocked(getPago).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('carga el pago con el ID de la URL', async () => {
    renderPage('/pagos/1')

    await screen.findByLabelText(/^Alumno/)

    expect(getPago).toHaveBeenCalledWith('1', expect.any(AbortSignal))
  })

  it('muestra todos los datos del pago en modo solo lectura con aviso de trazabilidad', async () => {
    renderPage()

    expect(await screen.findByLabelText(/^ID$/)).toHaveValue('1')
    expect(screen.getByLabelText(/^Alumno/)).toHaveValue('Fernández, Martín')
    expect(screen.getByLabelText(/^ID de cuota/)).toHaveValue('2')
    expect(screen.getByLabelText(/^Período/)).toHaveValue('08/2026')
    expect(screen.getByLabelText(/^Fecha de pago/)).toHaveValue('2026-08-03')
    expect(screen.getByLabelText(/^Monto/)).toHaveValue(formatMoney(30000))
    expect(screen.getByLabelText(/^Medio de pago/)).toHaveValue('debito')
    expect(screen.getByLabelText(/^Registrado por/)).toHaveValue('Ana Pérez')

    expect(screen.getByRole('heading', { name: 'Pago #1' })).toBeInTheDocument()

    expect(screen.getByLabelText(/^Fecha de pago/)).toBeDisabled()
    expect(screen.getByLabelText(/^Monto/)).toBeDisabled()
    expect(screen.getByLabelText(/^Medio de pago/)).toBeDisabled()
    expect(
      screen.getByText(/solo se pueden corregir el medio y la fecha/i),
    ).toBeVisible()
  })

  it('al editar solo se habilitan el medio y la fecha de pago', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    expect(screen.getByLabelText(/^Medio de pago/)).toBeEnabled()
    expect(screen.getByLabelText(/^Fecha de pago/)).toBeEnabled()
    expect(screen.getByLabelText(/^Monto/)).toBeDisabled()
    expect(screen.getByLabelText(/^Alumno/)).toBeDisabled()
    expect(screen.getByLabelText(/^ID de cuota/)).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Anular pago' }),
    ).not.toBeInTheDocument()
  })

  it('al guardar manda solo lo que cambió y muestra el pago actualizado', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarPago).mockResolvedValue({
      ...pago,
      medioPago: 'transferencia',
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'transferencia',
    )
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarPago).toHaveBeenCalledWith(1, {
      medioPago: 'transferencia',
    })
    expect(
      await screen.findByText('Pago actualizado correctamente.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^Medio de pago/)).toHaveValue('transferencia')
    expect(screen.getByLabelText(/^Medio de pago/)).toBeDisabled()
  })

  it('si no hay cambios avisa y no llama al back', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('No hay cambios para guardar.')).toBeInTheDocument()
    expect(actualizarPago).not.toHaveBeenCalled()
  })

  it('muestra el error del back al guardar y sigue en modo edición', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarPago).mockRejectedValue(
      new ApiError('fechaPago debe ser una fecha válida AAAA-MM-DD', 400),
    )
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.selectOptions(screen.getByLabelText(/^Medio de pago/), 'credito')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'fechaPago debe ser una fecha válida AAAA-MM-DD',
    )
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  })

  it('Cancelar descarta los cambios y vuelve a solo lectura', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.selectOptions(screen.getByLabelText(/^Medio de pago/), 'credito')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByLabelText(/^Medio de pago/)).toHaveValue('debito')
    expect(screen.getByLabelText(/^Medio de pago/)).toBeDisabled()
    expect(actualizarPago).not.toHaveBeenCalled()
  })

  it('permite abrir la cuota asociada y volver al listado', async () => {
    const user = userEvent.setup()

    renderPage()
    await screen.findByLabelText(/^Alumno/)

    expect(
      screen.getByRole('link', { name: /Volver al listado/ }),
    ).toHaveAttribute('href', '/pagos')

    await user.click(screen.getByRole('button', { name: 'Ver cuota asociada' }))

    expect(
      screen.getByRole('heading', { name: 'Detalle de cuota' }),
    ).toBeInTheDocument()
  })

  it('pide confirmación para anular y, si acepta, llama a DELETE y vuelve al listado', async () => {
    const user = userEvent.setup()
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(eliminarPago).mockResolvedValue()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Anular pago' }))

    expect(confirmar).toHaveBeenCalledWith(
      '¿Querés anular el pago #1 de Fernández, Martín (08/2026)? La cuota volverá a quedar impaga.',
    )
    expect(eliminarPago).toHaveBeenCalledWith(1)
    expect(
      await screen.findByRole('heading', { name: 'Listado de pagos' }),
    ).toBeInTheDocument()
  })

  it('si cancela la confirmación no anula el pago', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Anular pago' }))

    expect(eliminarPago).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Pago #1' })).toBeInTheDocument()
  })

  it('muestra el error del back si falla la anulación', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(eliminarPago).mockRejectedValue(
      new ApiError('No tenés permiso para realizar esta acción', 403),
    )

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Anular pago' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tenés permiso para realizar esta acción',
    )
  })

  it('muestra el mensaje del back si el pago no existe', async () => {
    vi.mocked(getPago).mockRejectedValue(
      new ApiError('Pago no encontrado', 404),
    )

    renderPage('/pagos/999')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pago no encontrado',
    )
    expect(screen.queryByLabelText(/^Alumno/)).not.toBeInTheDocument()
  })

  it('muestra un error si no se puede conectar al cargar', async () => {
    vi.mocked(getPago).mockRejectedValue(new Error('Failed to fetch'))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    )
  })

  it('para el perfil Alumno muestra el detalle en lectura sin acciones de Administración', async () => {
    vi.mocked(useProfile).mockReturnValue({ profile: 'alumno' })

    renderPage()

    expect(await screen.findByLabelText(/^ID$/)).toHaveValue('1')
    expect(
      screen.queryByRole('button', { name: 'Anular pago' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Ver cuota asociada' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Editar' }),
    ).not.toBeInTheDocument()
  })
})
