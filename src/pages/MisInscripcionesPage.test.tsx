import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Inscripcion } from '../models/inscripcion'
import { ApiError } from '../services/api'
import {
  cancelarInscripcion,
  getInscripciones,
} from '../services/inscripciones'
import { MisInscripcionesPage } from './MisInscripcionesPage'

vi.mock('../services/inscripciones', () => ({
  getInscripciones: vi.fn(),
  cancelarInscripcion: vi.fn(),
}))

function inscripcion(
  id: number,
  nombre: string,
  estado: Inscripcion['estado'],
): Inscripcion {
  return {
    id,
    alumno: { id: 7, nombre: 'Lucía', apellido: 'Gómez' },
    clase: { id: id + 100, nombre },
    fechaInscripcion: '2026-10-05',
    estado,
  }
}

const inscripciones = [
  inscripcion(1, 'Yoga tarde', 'activa'),
  inscripcion(2, 'Spinning noche', 'cancelada'),
]

function pagina(data: Inscripcion[]) {
  return {
    data,
    meta: { page: 1, limit: 10, total: data.length, totalPages: 1 },
  }
}

function fila(nombre: string) {
  return screen.getByText(nombre).closest('tr') as HTMLElement
}

beforeEach(() => {
  vi.mocked(getInscripciones).mockReset()
  vi.mocked(cancelarInscripcion).mockReset()
  vi.mocked(getInscripciones).mockResolvedValue(pagina(inscripciones))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MisInscripcionesPage', () => {
  it('muestra sus inscripciones y solo deja cancelar las activas', async () => {
    render(<MisInscripcionesPage />)

    await screen.findByText('Yoga tarde')
    expect(
      within(fila('Yoga tarde')).getByText('05/10/2026'),
    ).toBeInTheDocument()
    expect(within(fila('Yoga tarde')).getByText('Activa')).toBeInTheDocument()
    expect(
      within(fila('Yoga tarde')).getByRole('button', { name: 'Cancelar' }),
    ).toBeInTheDocument()
    expect(
      within(fila('Spinning noche')).getByText('Cancelada'),
    ).toBeInTheDocument()
    expect(within(fila('Spinning noche')).queryByRole('button')).toBeNull()
  })

  it('pide confirmación y, si acepta, cancela y recarga', async () => {
    const user = userEvent.setup()
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(cancelarInscripcion).mockResolvedValue()
    render(<MisInscripcionesPage />)
    await screen.findByText('Yoga tarde')

    await user.click(
      within(fila('Yoga tarde')).getByRole('button', { name: 'Cancelar' }),
    )

    expect(confirmar).toHaveBeenCalledWith(
      '¿Querés cancelar tu inscripción a Yoga tarde?',
    )
    expect(cancelarInscripcion).toHaveBeenCalledWith(1)
    expect(
      await screen.findByText('Cancelaste tu inscripción a Yoga tarde.'),
    ).toBeInTheDocument()
    expect(getInscripciones).toHaveBeenCalledTimes(2)
  })

  it('si no confirma, no cancela nada', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<MisInscripcionesPage />)
    await screen.findByText('Yoga tarde')

    await user.click(
      within(fila('Yoga tarde')).getByRole('button', { name: 'Cancelar' }),
    )

    expect(cancelarInscripcion).not.toHaveBeenCalled()
  })

  it('muestra el error del back al cancelar', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(cancelarInscripcion).mockRejectedValue(
      new ApiError('La inscripción ya estaba cancelada', 409),
    )
    render(<MisInscripcionesPage />)
    await screen.findByText('Yoga tarde')

    await user.click(
      within(fila('Yoga tarde')).getByRole('button', { name: 'Cancelar' }),
    )

    expect(
      await screen.findByText('La inscripción ya estaba cancelada'),
    ).toBeInTheDocument()
  })

  it('muestra un mensaje si todavía no tiene inscripciones', async () => {
    vi.mocked(getInscripciones).mockResolvedValue(pagina([]))
    render(<MisInscripcionesPage />)

    expect(
      await screen.findByText('Todavía no te inscribiste a ninguna clase.'),
    ).toBeInTheDocument()
  })
})
