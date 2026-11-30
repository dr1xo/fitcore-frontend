import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Inscripcion } from '../models/inscripcion'
import { ApiError } from '../services/api'
import {
  actualizarInscripcion,
  getInscripcion,
} from '../services/inscripciones'
import { InscripcionDetallePage } from './InscripcionDetallePage'

vi.mock('../services/inscripciones', () => ({
  getInscripcion: vi.fn(),
  actualizarInscripcion: vi.fn(),
}))

const activa: Inscripcion = {
  id: 1,
  alumno: { id: 2, nombre: 'Martín', apellido: 'Fernández' },
  clase: { id: 2, nombre: 'Funcional intermedio mañana' },
  fechaInscripcion: '2026-10-01',
  estado: 'activa',
}

function renderPage(id = '1') {
  return render(
    <MemoryRouter initialEntries={[`/inscripciones/${id}`]}>
      <Routes>
        <Route path="/inscripciones/:id" element={<InscripcionDetallePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

async function abrirEdicion() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Editar' }))
  return user
}

beforeEach(() => {
  vi.mocked(getInscripcion).mockReset()
  vi.mocked(actualizarInscripcion).mockReset()
  vi.mocked(getInscripcion).mockResolvedValue(activa)
})

describe('InscripcionDetallePage', () => {
  it('muestra los datos de la inscripción en modo ver', async () => {
    renderPage()

    expect(
      await screen.findByRole('heading', { name: 'Inscripción #1' }),
    ).toBeInTheDocument()
    expect(getInscripcion).toHaveBeenCalledWith('1', expect.any(AbortSignal))
    expect(screen.getByLabelText(/ID del alumno/)).toHaveValue(2)
    expect(screen.getByLabelText(/ID de la clase/)).toHaveValue(2)
    expect(screen.getByLabelText(/Fecha de inscripción/)).toHaveValue(
      '2026-10-01',
    )
    expect(screen.getByText('Fernández, Martín')).toBeInTheDocument()
    expect(screen.getByLabelText(/Estado/)).toBeDisabled()
  })

  it('al editar solo se puede cambiar el estado', async () => {
    renderPage()
    await abrirEdicion()

    expect(screen.getByLabelText(/Estado/)).toBeEnabled()
    expect(screen.getByLabelText(/ID del alumno/)).toBeDisabled()
    expect(screen.getByLabelText(/ID de la clase/)).toBeDisabled()
    expect(screen.getByLabelText(/Fecha de inscripción/)).toBeDisabled()
  })

  it('al guardar manda solo el estado y muestra la confirmación', async () => {
    vi.mocked(actualizarInscripcion).mockResolvedValue({
      ...activa,
      estado: 'cancelada',
    })
    renderPage()
    const user = await abrirEdicion()

    await user.selectOptions(screen.getByLabelText(/Estado/), 'cancelada')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarInscripcion).toHaveBeenCalledWith(
      '1',
      { estado: 'cancelada' },
      expect.any(AbortSignal),
    )
    expect(
      await screen.findByText('Inscripción actualizada correctamente.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.getAllByText('Cancelada').length).toBeGreaterThan(0)
  })

  it('si el estado no cambió avisa y no llama al back', async () => {
    renderPage()
    const user = await abrirEdicion()

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      screen.getByText('Elegí un estado distinto al actual.'),
    ).toBeInTheDocument()
    expect(actualizarInscripcion).not.toHaveBeenCalled()
  })

  it('muestra el error del back y sigue en modo edición', async () => {
    vi.mocked(getInscripcion).mockResolvedValue({
      ...activa,
      estado: 'cancelada',
    })
    vi.mocked(actualizarInscripcion).mockRejectedValue(
      new ApiError('La clase no tiene cupos disponibles', 409),
    )
    renderPage()
    const user = await abrirEdicion()

    await user.selectOptions(screen.getByLabelText(/Estado/), 'activa')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('La clase no tiene cupos disponibles'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  })

  it('Cancelar deja el estado como estaba y sale de la edición', async () => {
    renderPage()
    const user = await abrirEdicion()

    await user.selectOptions(screen.getByLabelText(/Estado/), 'cancelada')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByLabelText(/Estado/)).toHaveValue('activa')
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(actualizarInscripcion).not.toHaveBeenCalled()
  })

  it('si falla la carga muestra el error y permite reintentar', async () => {
    vi.mocked(getInscripcion).mockRejectedValueOnce(
      new ApiError('Inscripción no encontrada', 404),
    )
    renderPage()

    expect(
      await screen.findByText('Inscripción no encontrada'),
    ).toBeInTheDocument()

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(
      await screen.findByRole('heading', { name: 'Inscripción #1' }),
    ).toBeInTheDocument()
  })

  it('con un ID inválido avisa sin llamar al back', () => {
    renderPage('abc')

    expect(
      screen.getByText('El ID de la inscripción no es válido.'),
    ).toBeInTheDocument()
    expect(getInscripcion).not.toHaveBeenCalled()
  })
})
