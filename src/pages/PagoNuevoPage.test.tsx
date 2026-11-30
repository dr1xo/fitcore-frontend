import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { getCuotas } from '../services/cuotas'
import { crearPago } from '../services/pagos'
import type { Cuota } from '../types/cuota'
import { PagoNuevoPage } from './PagoNuevoPage'

vi.mock('../services/cuotas', () => ({
  getCuotas: vi.fn(),
}))

vi.mock('../services/pagos', () => ({
  crearPago: vi.fn(),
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

const cuotaPendiente: Cuota = {
  id: 113,
  alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
  periodo: '2026-12',
  monto: 30000,
  fechaVencimiento: '2026-12-10',
  estado: 'pendiente',
  pago: null,
}

const pagoCreado: Pago = {
  id: 93,
  cuota: {
    id: 1,
    periodo: '2026-08',
    alumno: { id: 1, nombre: 'Lucía', apellido: 'Gómez' },
  },
  fechaPago: '2026-11-30',
  monto: 25000,
  medioPago: 'transferencia',
  registradoPor: { id: 1, nombre: 'Ana Pérez' },
}

function DetallePrueba() {
  const { id } = useParams()
  return <h1>Detalle del pago {id}</h1>
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/pagos/nuevo']}>
      <Routes>
        <Route path="/pagos/nuevo" element={<PagoNuevoPage />} />
        <Route path="/pagos" element={<h1>Listado de pagos</h1>} />
        <Route path="/pagos/:id" element={<DetallePrueba />} />
      </Routes>
    </MemoryRouter>,
  )
}

function pagina(data: Cuota[]) {
  return {
    data,
    meta: { page: 1, limit: 100, total: data.length, totalPages: 1 },
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getCuotas).mockImplementation(async (query) => {
    if (query.estado === 'vencida') return pagina([cuotaVencida])
    if (query.estado === 'pendiente') return pagina([cuotaPendiente])
    return pagina([])
  })
})

describe('PagoNuevoPage', () => {
  it('muestra un indicador mientras carga las cuotas impagas', () => {
    vi.mocked(getCuotas).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('carga las cuotas vencidas y pendientes y autocompleta el monto al elegir una', async () => {
    const user = userEvent.setup()
    renderPage()

    const selectCuota = await screen.findByLabelText(/^Cuota/)
    await user.selectOptions(selectCuota, '1')

    expect(screen.getByLabelText(/^Monto/)).toHaveValue(25000)

    await user.selectOptions(selectCuota, '113')
    expect(screen.getByLabelText(/^Monto/)).toHaveValue(30000)
  })

  it('muestra mensajes claros de validación y no llama a POST si faltan datos obligatorios', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByLabelText(/^Cuota/)
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(screen.getByText('Seleccioná una cuota impaga')).toBeVisible()
    expect(screen.getByText('Ingresá el monto del pago')).toBeVisible()
    expect(screen.getByText('Seleccioná un medio de pago')).toBeVisible()
    expect(crearPago).not.toHaveBeenCalled()
  })

  it('valida que el monto sea positivo, tenga hasta dos decimales y coincida con la cuota', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )

    const monto = screen.getByLabelText(/^Monto/)

    await user.clear(monto)
    await user.type(monto, '0')
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))
    expect(screen.getByText('Ingresá un monto mayor a 0')).toBeVisible()

    await user.clear(monto)
    await user.type(monto, '25000.123')
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))
    expect(
      screen.getByText('El monto puede tener hasta dos decimales'),
    ).toBeVisible()

    await user.clear(monto)
    await user.type(monto, '20000')
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))
    expect(
      screen.getByText(/El monto debe coincidir con el de la cuota/),
    ).toBeVisible()

    expect(crearPago).not.toHaveBeenCalled()
  })

  it('llama a POST /pagos con los datos válidos y muestra confirmación con acceso al detalle', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockResolvedValue(pagoCreado)

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'transferencia',
    )
    fireEvent.change(screen.getByLabelText(/^Fecha de pago/), {
      target: { value: '2026-11-30' },
    })

    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(crearPago).toHaveBeenCalledWith(
      {
        cuotaId: 1,
        monto: 25000,
        medioPago: 'transferencia',
        fechaPago: '2026-11-30',
      },
      expect.any(AbortSignal),
    )

    expect(
      await screen.findByText(/El pago #93 se registró correctamente/),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Ver detalle del pago' }),
    )
    expect(
      screen.getByRole('heading', { name: 'Detalle del pago 93' }),
    ).toBeInTheDocument()
  })

  it('omite fechaPago si se deja vacía para que el backend use la fecha del día', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockResolvedValue(pagoCreado)

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(crearPago).toHaveBeenCalledWith(
      {
        cuotaId: 1,
        monto: 25000,
        medioPago: 'efectivo',
      },
      expect.any(AbortSignal),
    )
  })

  it('muestra el error del back si el POST falla y conserva el formulario', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockRejectedValue(
      new ApiError('La cuota ya tiene un pago registrado', 409),
    )

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La cuota ya tiene un pago registrado',
    )
    expect(screen.getByLabelText(/^Cuota/)).toHaveValue('1')
  })

  it('informa cuando no hay cuotas impagas disponibles para registrar pagos', async () => {
    vi.mocked(getCuotas).mockResolvedValue(pagina([]))

    renderPage()

    expect(
      await screen.findByText(
        'No hay cuotas pendientes o vencidas para cobrar.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Registrar pago' }),
    ).toBeDisabled()
  })
})
