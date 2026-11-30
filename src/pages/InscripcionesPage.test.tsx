import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Inscripcion } from '../models/inscripcion'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getClases } from '../services/clases'
import { getInscripciones } from '../services/inscripciones'
import { InscripcionesPage } from './InscripcionesPage'

vi.mock('../services/inscripciones', () => ({
  getInscripciones: vi.fn(),
}))
vi.mock('../services/alumnos', () => ({
  getAlumnos: vi.fn(),
}))
vi.mock('../services/clases', () => ({
  getClases: vi.fn(),
}))

const inscripciones: Inscripcion[] = [
  {
    id: 12,
    alumno: { id: 1, nombre: 'Lucía', apellido: 'Gómez' },
    clase: { id: 3, nombre: 'Funcional' },
    fechaInscripcion: '2026-10-05',
    estado: 'activa',
  },
  {
    id: 7,
    alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
    clase: { id: 5, nombre: 'Spinning' },
    fechaInscripcion: '2026-10-01',
    estado: 'cancelada',
  },
]

function pagina(
  data: Inscripcion[],
  total = data.length,
  page = 1,
  limit = 10,
) {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/inscripciones']}>
      <Routes>
        <Route path="/inscripciones" element={<InscripcionesPage />} />
        <Route path="/inscripciones/:id" element={<h1>Detalle abierto</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

// Busca dentro de la tabla (el nombre del alumno también está en el filtro).
function enTabla(texto: string) {
  return within(screen.getByRole('table')).findByText(texto)
}

function ultimaConsulta() {
  const llamadas = vi.mocked(getInscripciones).mock.calls
  return llamadas[llamadas.length - 1][0]
}

beforeEach(() => {
  vi.mocked(getInscripciones).mockReset()
  vi.mocked(getInscripciones).mockResolvedValue(pagina(inscripciones))
  vi.mocked(getAlumnos).mockResolvedValue({
    data: [
      {
        id: 1,
        usuarioId: 11,
        dni: '1',
        nombre: 'Lucía',
        apellido: 'Gómez',
        email: 'l@mail.com',
        telefono: '',
        fechaAlta: '2024-01-01',
        estado: 'activo',
      },
    ],
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  })
  vi.mocked(getClases).mockResolvedValue({
    data: [
      {
        id: 3,
        nombre: 'Funcional',
        tipo: 'Funcional',
        cupoMaximo: 20,
        cuposOcupados: 1,
        cuposDisponibles: 19,
        profesor: { id: 1, nombre: 'Juan', apellido: 'Pérez' },
      },
    ],
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  })
})

describe('InscripcionesPage', () => {
  it('muestra las inscripciones con alumno, clase, fecha y estado', async () => {
    renderPage()

    await enTabla('Gómez, Lucía')
    const filas = screen.getAllByRole('row')
    expect(within(filas[1]).getByText('Gómez, Lucía')).toBeInTheDocument()
    expect(within(filas[1]).getByText('Funcional')).toBeInTheDocument()
    expect(within(filas[1]).getByText('05/10/2026')).toBeInTheDocument()
    expect(within(filas[1]).getByText('Activa')).toBeInTheDocument()
    expect(within(filas[2]).getByText('Cancelada')).toBeInTheDocument()
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(ultimaConsulta()).toEqual({
      page: 1,
      limit: 10,
      alumnoId: '',
      claseId: '',
      fecha: '',
    })
  })

  it('filtra por alumno, clase y fecha, volviendo a la página 1', async () => {
    const user = userEvent.setup()
    renderPage()
    await enTabla('Gómez, Lucía')
    await screen.findByRole('option', { name: 'Gómez, Lucía' })

    await user.selectOptions(screen.getByLabelText('Alumno'), '1')
    expect(ultimaConsulta()).toMatchObject({ alumnoId: '1', page: 1 })

    await user.selectOptions(screen.getByLabelText('Clase'), '3')
    expect(ultimaConsulta()).toMatchObject({ alumnoId: '1', claseId: '3' })

    await user.type(screen.getByLabelText('Fecha de inscripción'), '2026-10-05')
    await waitFor(() =>
      expect(ultimaConsulta()).toMatchObject({ fecha: '2026-10-05' }),
    )

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(ultimaConsulta()).toMatchObject({
      alumnoId: '',
      claseId: '',
      fecha: '',
    })
  })

  it('cambia de página y de cantidad de registros por página', async () => {
    const user = userEvent.setup()
    vi.mocked(getInscripciones).mockResolvedValue(pagina(inscripciones, 25))
    renderPage()
    await enTabla('Gómez, Lucía')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(ultimaConsulta()).toMatchObject({ page: 2 })

    await enTabla('Gómez, Lucía')
    await user.selectOptions(
      screen.getByLabelText('Registros por página'),
      '20',
    )
    expect(ultimaConsulta()).toMatchObject({ limit: 20, page: 1 })
  })

  it('al hacer click en una fila abre el detalle', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await enTabla('Gómez, Lucía'))

    expect(
      screen.getByRole('heading', { name: 'Detalle abierto' }),
    ).toBeInTheDocument()
  })

  it('muestra un mensaje si no hay inscripciones', async () => {
    vi.mocked(getInscripciones).mockResolvedValue(pagina([]))
    renderPage()

    expect(
      await screen.findByText('No se encontraron inscripciones.'),
    ).toBeInTheDocument()
  })

  it('muestra el error del servidor', async () => {
    vi.mocked(getInscripciones).mockRejectedValue(
      new ApiError('La sesión es inválida o venció', 401),
    )
    renderPage()

    expect(
      await screen.findByText('La sesión es inválida o venció'),
    ).toBeInTheDocument()
  })
})
