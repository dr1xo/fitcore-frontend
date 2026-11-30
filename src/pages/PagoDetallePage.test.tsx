import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { eliminarPago, getPago } from '../services/pagos'
import { formatMoney } from '../utils/format'
import { PagoDetallePage } from './PagoDetallePage'
import { useProfile } from '../hooks/useProfile'

vi.mock('../hooks/useProfile', () => ({
  useProfile: vi.fn(),
}))

vi.mock('../services/pagos', () => ({
  getPago: vi.fn(),
  eliminarPago: vi.fn(),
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
      screen.getByText(/no se editan para conservar trazabilidad/i),
    ).toBeVisible()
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
  })
})
