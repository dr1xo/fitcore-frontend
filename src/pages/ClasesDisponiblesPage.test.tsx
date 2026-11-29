import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Clase } from '../models/clase'
import type { Inscripcion } from '../models/inscripcion'
import { ApiError } from '../services/api'
import { getMiPerfil } from '../services/auth'
import { getClases } from '../services/clases'
import { getInscripciones, inscribirse } from '../services/inscripciones'
import { ClasesDisponiblesPage } from './ClasesDisponiblesPage'

vi.mock('../services/auth', () => ({ getMiPerfil: vi.fn() }))
vi.mock('../services/clases', () => ({ getClases: vi.fn() }))
vi.mock('../services/inscripciones', () => ({
  getInscripciones: vi.fn(),
  inscribirse: vi.fn(),
}))

const profesor = { id: 1, nombre: 'Juan', apellido: 'Pérez' }

function clase(id: number, nombre: string, disponibles: number): Clase {
  return {
    id,
    nombre,
    tipo: 'Funcional',
    cupoMaximo: 20,
    cuposOcupados: 20 - disponibles,
    cuposDisponibles: disponibles,
    profesor,
  }
}

const clases = [
  clase(1, 'Funcional mañana', 5),
  clase(2, 'Spinning noche', 0),
  clase(3, 'Yoga tarde', 8),
]

const inscripcionActiva: Inscripcion = {
  id: 50,
  alumno: { id: 7, nombre: 'Lucía', apellido: 'Gómez' },
  clase: { id: 3, nombre: 'Yoga tarde' },
  fechaInscripcion: '2026-10-01',
  estado: 'activa',
}

function pagina<T>(data: T[]) {
  return {
    data,
    meta: { page: 1, limit: 10, total: data.length, totalPages: 1 },
  }
}

function fila(nombre: string) {
  return screen.getByText(nombre).closest('tr') as HTMLElement
}

beforeEach(() => {
  vi.mocked(getMiPerfil).mockReset()
  vi.mocked(getClases).mockReset()
  vi.mocked(getInscripciones).mockReset()
  vi.mocked(inscribirse).mockReset()

  vi.mocked(getMiPerfil).mockResolvedValue({
    id: 11,
    nombre: 'Lucía Gómez',
    email: 'lucia@mail.com',
    perfil: 'Alumno',
    activo: true,
    alumnoId: 7,
  })
  vi.mocked(getClases).mockResolvedValue(pagina(clases))
  vi.mocked(getInscripciones).mockResolvedValue(pagina([inscripcionActiva]))
})

describe('ClasesDisponiblesPage', () => {
  it('muestra las clases con sus cupos y el profesor', async () => {
    render(<ClasesDisponiblesPage />)

    await screen.findByText('Funcional mañana')
    expect(
      within(fila('Funcional mañana')).getByText('5 de 20'),
    ).toBeInTheDocument()
    expect(
      within(fila('Funcional mañana')).getByText('Juan Pérez'),
    ).toBeInTheDocument()
  })

  it('deshabilita las clases llenas y marca las que ya tiene', async () => {
    render(<ClasesDisponiblesPage />)
    await screen.findByText('Spinning noche')

    expect(
      await within(fila('Yoga tarde')).findByRole('button', {
        name: 'Inscripto',
      }),
    ).toBeDisabled()
    expect(
      within(fila('Spinning noche')).getByRole('button', { name: 'Sin cupo' }),
    ).toBeDisabled()
    expect(
      within(fila('Funcional mañana')).getByRole('button', {
        name: 'Inscribirme',
      }),
    ).toBeEnabled()
  })

  it('al inscribirse llama al back con su alumnoId y recarga los datos', async () => {
    const user = userEvent.setup()
    vi.mocked(inscribirse).mockResolvedValue({
      ...inscripcionActiva,
      id: 51,
      clase: { id: 1, nombre: 'Funcional mañana' },
    })
    render(<ClasesDisponiblesPage />)
    await screen.findByText('Funcional mañana')

    await user.click(
      await within(fila('Funcional mañana')).findByRole('button', {
        name: 'Inscribirme',
      }),
    )

    expect(inscribirse).toHaveBeenCalledWith(7, 1)
    expect(
      await screen.findByText('Te inscribiste a Funcional mañana.'),
    ).toBeInTheDocument()
    expect(getClases).toHaveBeenCalledTimes(2)
  })

  it('muestra el error del back si no se puede inscribir', async () => {
    const user = userEvent.setup()
    vi.mocked(inscribirse).mockRejectedValue(
      new ApiError('La clase no tiene cupos disponibles', 409),
    )
    render(<ClasesDisponiblesPage />)
    await screen.findByText('Funcional mañana')

    await user.click(
      await within(fila('Funcional mañana')).findByRole('button', {
        name: 'Inscribirme',
      }),
    )

    expect(
      await screen.findByText('La clase no tiene cupos disponibles'),
    ).toBeInTheDocument()
  })

  it('avisa si el usuario no tiene ficha de alumno', async () => {
    vi.mocked(getMiPerfil).mockResolvedValue({
      id: 131,
      nombre: 'Nuevo',
      email: 'nuevo@mail.com',
      perfil: 'Alumno',
      activo: true,
    })
    render(<ClasesDisponiblesPage />)

    expect(
      await screen.findByText(/no tiene una ficha de alumno/),
    ).toBeInTheDocument()
    expect(
      within(fila('Funcional mañana')).getByRole('button', {
        name: 'Inscribirme',
      }),
    ).toBeDisabled()
  })
})
