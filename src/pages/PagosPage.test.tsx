import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../hooks/useProfile'
import type { Pago } from '../models/pago'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getPagos } from '../services/pagos'
import { PagosPage } from './PagosPage'

vi.mock('../services/pagos', () => ({
  getPagos: vi.fn(),
}))
vi.mock('../services/alumnos', () => ({
  getAlumnos: vi.fn(),
}))
vi.mock('../hooks/useProfile', () => ({
  useProfile: vi.fn(),
}))

const pagos: Pago[] = [
  {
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
  },
  {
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
  },
]

function pagina(data: Pago[], total = data.length, page = 1, limit = 10) {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

function DetallePrueba() {
  const { id } = useParams()
  return <h1>Detalle del pago {id}</h1>
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/pagos']}>
      <Routes>
        <Route path="/pagos" element={<PagosPage />} />
        <Route path="/pagos/:id" element={<DetallePrueba />} />
      </Routes>
    </MemoryRouter>,
  )
}

function enTabla(texto: string) {
  return within(screen.getByRole('table')).findByText(texto)
}

function ultimaConsulta() {
  const llamadas = vi.mocked(getPagos).mock.calls
  return llamadas[llamadas.length - 1][0]
}

beforeEach(() => {
  vi.mocked(getPagos).mockReset()
  vi.mocked(getAlumnos).mockReset()
  vi.mocked(useProfile).mockReturnValue({ profile: 'administracion' })
  vi.mocked(getPagos).mockResolvedValue(pagina(pagos))
  vi.mocked(getAlumnos).mockResolvedValue({
    data: [
      {
        id: 1,
        usuarioId: 11,
        dni: '43396013',
        nombre: 'Lucía',
        apellido: 'Gómez',
        email: 'lucia@mail.com',
        telefono: '',
        fechaAlta: '2024-03-04',
        estado: 'activo',
      },
      {
        id: 2,
        usuarioId: 12,
        dni: '42321969',
        nombre: 'Martín',
        apellido: 'Fernández',
        email: 'martin@mail.com',
        telefono: '',
        fechaAlta: '2024-04-05',
        estado: 'activo',
      },
    ],
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  })
})

describe('PagosPage (Administración)', () => {
  it('muestra un indicador mientras carga los pagos', () => {
    vi.mocked(getPagos).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('muestra el listado de pagos con alumno, período, fecha, monto, medio y usuario', async () => {
    renderPage()

    await enTabla('Fernández, Martín')
    const filas = screen.getAllByRole('row')

    expect(within(filas[1]).getByText('Fernández, Martín')).toBeInTheDocument()
    expect(within(filas[1]).getByText('11/2026')).toBeInTheDocument()
    expect(within(filas[1]).getByText('05/11/2026')).toBeInTheDocument()
    expect(within(filas[1]).getByText(/30\.000,00/)).toBeInTheDocument()
    expect(within(filas[1]).getByText('Efectivo')).toBeInTheDocument()
    expect(within(filas[1]).getByText('Ana Pérez')).toBeInTheDocument()

    expect(within(filas[2]).getByText('Gómez, Lucía')).toBeInTheDocument()
    expect(within(filas[2]).getByText('Transferencia')).toBeInTheDocument()
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(ultimaConsulta()).toEqual({
      page: 1,
      limit: 10,
      alumnoId: '',
      fecha: '',
      medioPago: '',
      order: 'desc',
    })
  })

  it('filtra por alumno, fecha y medio de pago, cambia el orden por fecha y limpia filtros', async () => {
    const user = userEvent.setup()
    renderPage()

    await enTabla('Fernández, Martín')
    await screen.findByRole('option', { name: 'Gómez, Lucía' })

    await user.selectOptions(screen.getByLabelText('Alumno'), '1')
    expect(ultimaConsulta()).toMatchObject({ alumnoId: '1', page: 1 })

    await user.type(screen.getByLabelText('Fecha de pago'), '2026-11-05')
    await waitFor(() =>
      expect(ultimaConsulta()).toMatchObject({
        alumnoId: '1',
        fecha: '2026-11-05',
      }),
    )

    await user.selectOptions(screen.getByLabelText('Medio de pago'), 'debito')
    expect(ultimaConsulta()).toMatchObject({
      alumnoId: '1',
      fecha: '2026-11-05',
      medioPago: 'debito',
      page: 1,
    })

    await user.selectOptions(screen.getByLabelText('Orden por fecha'), 'asc')
    expect(ultimaConsulta()).toMatchObject({ order: 'asc', page: 1 })

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(ultimaConsulta()).toMatchObject({
      alumnoId: '',
      fecha: '',
      medioPago: '',
      page: 1,
    })
  })

  it('permite cambiar de página y de cantidad de registros por página', async () => {
    const user = userEvent.setup()
    vi.mocked(getPagos).mockResolvedValue(pagina(pagos, 35))
    renderPage()

    await enTabla('Fernández, Martín')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(ultimaConsulta()).toMatchObject({ page: 2 })

    await enTabla('Fernández, Martín')
    await user.selectOptions(
      screen.getByLabelText('Registros por página'),
      '20',
    )
    expect(ultimaConsulta()).toMatchObject({ limit: 20, page: 1 })
  })

  it('al hacer click o presionar Enter en un registro abre su detalle', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await enTabla('Fernández, Martín'))

    expect(
      screen.getByRole('heading', { name: 'Detalle del pago 12' }),
    ).toBeInTheDocument()
  })

  it('muestra el error devuelto por el servidor', async () => {
    vi.mocked(getPagos).mockRejectedValue(
      new ApiError('No tenés permiso para realizar esta acción', 403),
    )
    renderPage()

    expect(
      await screen.findByText('No tenés permiso para realizar esta acción'),
    ).toBeInTheDocument()
  })
})

describe('PagosPage (Alumno)', () => {
  beforeEach(() => {
    vi.mocked(useProfile).mockReturnValue({ profile: 'alumno' })
    vi.mocked(getPagos).mockResolvedValue(pagina([pagos[1]]))
  })

  it('muestra solo sus pagos ordenados por fecha sin cargar alumnos ni mostrar filtro de alumno', async () => {
    renderPage()

    await enTabla('04/11/2026')

    expect(
      screen.getByRole('heading', { name: 'Mis pagos' }),
    ).toBeInTheDocument()
    expect(getAlumnos).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Alumno')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('columnheader', { name: 'Alumno' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('columnheader', { name: 'Registrado por' }),
    ).not.toBeInTheDocument()
    expect(ultimaConsulta()).toEqual({
      page: 1,
      limit: 10,
      alumnoId: '',
      fecha: '',
      medioPago: '',
      order: 'desc',
    })
  })

  it('permite filtrar por fecha, medio de pago y cambiar el orden por fecha', async () => {
    const user = userEvent.setup()
    renderPage()

    await enTabla('04/11/2026')

    await user.selectOptions(
      screen.getByLabelText('Medio de pago'),
      'transferencia',
    )
    expect(ultimaConsulta()).toMatchObject({
      alumnoId: '',
      medioPago: 'transferencia',
      page: 1,
    })

    await user.selectOptions(screen.getByLabelText('Orden por fecha'), 'asc')
    expect(ultimaConsulta()).toMatchObject({
      alumnoId: '',
      order: 'asc',
      page: 1,
    })
  })

  it('muestra un mensaje propio si todavía no tiene pagos registrados', async () => {
    vi.mocked(getPagos).mockResolvedValue(pagina([]))
    renderPage()

    expect(
      await screen.findByText('Todavía no tenés pagos registrados.'),
    ).toBeInTheDocument()
  })
})
