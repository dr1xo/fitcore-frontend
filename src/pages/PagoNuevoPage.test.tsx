import { fireEvent, render, screen, within } from '@testing-library/react'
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

const otraCuotaVencida: Cuota = {
  id: 27,
  alumno: { id: 9, nombre: 'Julieta', apellido: 'Álvarez' },
  periodo: '2026-09',
  monto: 25000,
  fechaVencimiento: '2026-09-10',
  estado: 'vencida',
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

function pagina(data: Cuota[], page = 1, totalPages = 1) {
  return {
    data,
    meta: { page, limit: 100, total: data.length, totalPages },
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

  it('recorre todas las páginas de cuotas impagas y ordena las opciones por alumno', async () => {
    vi.mocked(getCuotas).mockImplementation(async (query) => {
      if (query.estado === 'vencida' && query.page === 1) {
        return pagina([cuotaVencida], 1, 2)
      }
      if (query.estado === 'vencida' && query.page === 2) {
        return pagina([otraCuotaVencida], 2, 2)
      }
      if (query.estado === 'pendiente') {
        return pagina([cuotaPendiente], 1, 1)
      }
      return pagina([])
    })

    renderPage()

    const selectCuota = await screen.findByLabelText(/^Cuota/)
    const opciones = within(selectCuota)
      .getAllByRole('option')
      .map((opcion) => opcion.textContent)

    expect(opciones[0]).toBe('Seleccioná una cuota')
    expect(opciones[1]).toMatch(/^Álvarez, Julieta/)
    expect(opciones[2]).toMatch(/^Fernández, Martín/)
    expect(opciones[3]).toMatch(/^Gómez, Lucía/)
  })

  it('permite reintentar si falla la carga inicial de cuotas', async () => {
    const user = userEvent.setup()
    vi.mocked(getCuotas).mockRejectedValueOnce(new Error('Failed to fetch'))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar las cuotas impagas. Intentá nuevamente.',
    )

    vi.mocked(getCuotas).mockImplementation(async (query) => {
      if (query.estado === 'vencida') return pagina([cuotaVencida])
      if (query.estado === 'pendiente') return pagina([cuotaPendiente])
      return pagina([])
    })

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByLabelText(/^Cuota/)).toBeEnabled()
  })

  it('muestra mensajes claros de validación, marca campos inválidos y limpia el error al editar', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByLabelText(/^Cuota/)
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(screen.getByText('Seleccioná una cuota impaga')).toBeVisible()
    expect(screen.getByText('Ingresá el monto del pago')).toBeVisible()
    expect(screen.getByText('Seleccioná un medio de pago')).toBeVisible()
    expect(screen.getByLabelText(/^Cuota/)).toBeInvalid()
    expect(screen.getByLabelText(/^Monto/)).toBeInvalid()
    expect(screen.getByLabelText(/^Medio de pago/)).toBeInvalid()
    expect(crearPago).not.toHaveBeenCalled()

    await user.selectOptions(screen.getByLabelText(/^Cuota/), '1')
    expect(
      screen.queryByText('Seleccioná una cuota impaga'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('Ingresá el monto del pago'),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Cuota/)).not.toBeInvalid()

    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    expect(
      screen.queryByText('Seleccioná un medio de pago'),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Medio de pago/)).not.toBeInvalid()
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

  it('deshabilita el formulario mientras se registra el pago', async () => {
    const user = userEvent.setup()
    let resolverEnvio: ((pago: Pago) => void) | undefined

    vi.mocked(crearPago).mockImplementation(
      () =>
        new Promise<Pago>((resolve) => {
          resolverEnvio = resolve
        }),
    )

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    const botonGuardando = screen.getByRole('button', {
      name: 'Registrando...',
    })
    expect(botonGuardando).toBeDisabled()
    expect(botonGuardando).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    expect(screen.getByLabelText(/^Cuota/)).toBeDisabled()

    resolverEnvio?.(pagoCreado)

    expect(
      await screen.findByRole('heading', { name: 'Pago registrado' }),
    ).toBeInTheDocument()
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

  it('permite registrar otro pago recargando las cuotas impagas', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockResolvedValue(pagoCreado)

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    await user.click(
      await screen.findByRole('button', { name: 'Registrar otro pago' }),
    )

    const selectCuota = await screen.findByLabelText(/^Cuota/)
    expect(selectCuota).toHaveValue('')
    expect(screen.getByLabelText(/^Monto/)).toHaveValue(null)
    // 2 llamadas iniciales (vencida + pendiente) + 2 al recargar.
    expect(getCuotas).toHaveBeenCalledTimes(4)
  })

  it('permite volver al listado desde la confirmación del pago', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockResolvedValue(pagoCreado)

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    await user.click(
      await screen.findByRole('button', { name: 'Volver al listado' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Listado de pagos' }),
    ).toBeInTheDocument()
  })

  it('al presionar Cancelar vuelve al listado sin registrar ningún pago', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByLabelText(/^Cuota/)
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(
      screen.getByRole('heading', { name: 'Listado de pagos' }),
    ).toBeInTheDocument()
    expect(crearPago).not.toHaveBeenCalled()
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

  it('muestra un mensaje genérico si falla la conexión al registrar el pago', async () => {
    const user = userEvent.setup()
    vi.mocked(crearPago).mockRejectedValue(new Error('Failed to fetch'))

    renderPage()

    await user.selectOptions(await screen.findByLabelText(/^Cuota/), '1')
    await user.selectOptions(
      screen.getByLabelText(/^Medio de pago/),
      'efectivo',
    )
    await user.click(screen.getByRole('button', { name: 'Registrar pago' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo registrar el pago. Intentá nuevamente.',
    )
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
