import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { HorarioNuevoPage } from './HorarioNuevoPage'
import {
  createHorario,
  getClasesParaHorarios,
  type CreateHorarioDTO,
} from '../services/horarios'
import { ApiError } from '../services/api'
import type { Clase } from '../models/clase'

vi.mock('../services/horarios', () => ({
  createHorario: vi.fn(),
  getClasesParaHorarios: vi.fn(),
}))

const clase: Clase = {
  id: 3,
  nombre: 'Funcional',
  tipo: 'Funcional',
  cupoMaximo: 20,
  cuposOcupados: 10,
  cuposDisponibles: 10,
  profesor: {
    id: 2,
    nombre: 'Juan',
    apellido: 'Pérez',
  },
}

const datos: CreateHorarioDTO = {
  claseId: 3,
  diaSemana: 'martes',
  horaInicio: '10:00',
  horaFin: '11:00',
}

function renderPagina() {
  return render(
    <MemoryRouter initialEntries={['/horarios/nuevo']}>
      <Routes>
        <Route path="/horarios/nuevo" element={<HorarioNuevoPage />} />

        <Route path="/horarios" element={<h1>Listado de horarios</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function completarFormulario(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(
    await screen.findByLabelText(/Clase/i),
    String(datos.claseId),
  )

  await user.selectOptions(
    screen.getByLabelText(/Día de semana/i),
    datos.diaSemana,
  )

  fireEvent.change(screen.getByLabelText(/Hora de inicio/i), {
    target: { value: datos.horaInicio },
  })

  fireEvent.change(screen.getByLabelText(/Hora de fin/i), {
    target: { value: datos.horaFin },
  })
}

describe('HorarioNuevoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(getClasesParaHorarios).mockResolvedValue([clase])

    vi.mocked(createHorario).mockResolvedValue({
      id: 31,
      ...datos,
    })
  })

  it('muestra el formulario de alta y carga las clases', async () => {
    renderPagina()

    expect(
      screen.getByRole('heading', { name: 'Nuevo horario' }),
    ).toBeInTheDocument()

    expect(
      await screen.findByRole('option', { name: 'Funcional' }),
    ).toBeInTheDocument()

    expect(getClasesParaHorarios).toHaveBeenCalledWith(expect.any(AbortSignal))

    expect(screen.getByLabelText(/Día de semana/i)).toBeEnabled()
    expect(screen.getByLabelText(/Hora de inicio/i)).toBeEnabled()
    expect(screen.getByLabelText(/Hora de fin/i)).toBeEnabled()
  })

  it('completa automáticamente el profesor al seleccionar una clase', async () => {
    const user = userEvent.setup()

    renderPagina()

    await user.selectOptions(await screen.findByLabelText(/Clase/i), '3')

    expect(screen.getByLabelText('Profesor')).toHaveValue('Juan Pérez')
    expect(screen.getByLabelText('Profesor')).toBeDisabled()
  })

  it('valida que se seleccione una clase', async () => {
    const user = userEvent.setup()

    renderPagina()

    await user.click(await screen.findByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('Seleccioná una clase válida.')).toBeInTheDocument()

    expect(createHorario).not.toHaveBeenCalled()
  })

  it('valida que se seleccione un día de la semana', async () => {
    const user = userEvent.setup()

    renderPagina()

    await user.selectOptions(await screen.findByLabelText(/Clase/i), '3')

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      screen.getByText('Seleccioná un día de la semana.'),
    ).toBeInTheDocument()

    expect(createHorario).not.toHaveBeenCalled()
  })

  it('valida que se completen las horas de inicio y fin', async () => {
    const user = userEvent.setup()

    renderPagina()

    await user.selectOptions(await screen.findByLabelText(/Clase/i), '3')

    await user.selectOptions(screen.getByLabelText(/Día de semana/i), 'martes')

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      screen.getByText('Completá las horas de inicio y fin.'),
    ).toBeInTheDocument()

    expect(createHorario).not.toHaveBeenCalled()
  })

  it.each(['09:00', '10:00'])(
    'rechaza una hora de fin inválida: %s',
    async (horaFin) => {
      const user = userEvent.setup()

      renderPagina()

      await completarFormulario(user)

      fireEvent.change(screen.getByLabelText(/Hora de fin/i), {
        target: { value: horaFin },
      })

      await user.click(screen.getByRole('button', { name: 'Guardar' }))

      expect(
        screen.getByText(
          'La hora de fin debe ser posterior a la hora de inicio.',
        ),
      ).toBeInTheDocument()

      expect(createHorario).not.toHaveBeenCalled()
    },
  )

  it('crea el horario y vuelve al listado', async () => {
    const user = userEvent.setup()

    renderPagina()

    await completarFormulario(user)

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(createHorario).toHaveBeenCalledTimes(1)
    expect(createHorario).toHaveBeenCalledWith(datos)

    expect(
      await screen.findByRole('heading', {
        name: 'Listado de horarios',
      }),
    ).toBeInTheDocument()
  })

  it('muestra el error de superposición y mantiene el formulario', async () => {
    const user = userEvent.setup()

    vi.mocked(createHorario).mockRejectedValue(
      new ApiError('El horario se superpone con otro', 409),
    )

    renderPagina()

    await completarFormulario(user)

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('El horario se superpone con otro'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: 'Nuevo horario' }),
    ).toBeInTheDocument()

    expect(screen.getByLabelText(/Hora de inicio/i)).toHaveValue('10:00')
    expect(screen.getByLabelText(/Hora de fin/i)).toHaveValue('11:00')

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('muestra un error cuando no se pueden obtener las clases', async () => {
    vi.mocked(getClasesParaHorarios).mockRejectedValue(
      new ApiError('No se pudieron obtener las clases.', 500),
    )

    renderPagina()

    expect(
      await screen.findByText('No se pudieron obtener las clases.'),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: 'Guardar' }),
    ).not.toBeInTheDocument()
  })

  it('muestra un mensaje cuando no existen clases disponibles', async () => {
    vi.mocked(getClasesParaHorarios).mockResolvedValue([])

    renderPagina()

    expect(
      await screen.findByText(
        'No hay clases disponibles para registrar un horario.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: 'Guardar' }),
    ).not.toBeInTheDocument()
  })

  it('permite cancelar y regresar al listado sin guardar', async () => {
    const user = userEvent.setup()

    renderPagina()

    await completarFormulario(user)

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(
      await screen.findByRole('heading', {
        name: 'Listado de horarios',
      }),
    ).toBeInTheDocument()

    expect(createHorario).not.toHaveBeenCalled()
  })
})
