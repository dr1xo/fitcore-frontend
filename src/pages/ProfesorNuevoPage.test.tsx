import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { crearProfesor } from '../services/profesores'
import { getUsuarios } from '../services/usuarios'
import { ProfesorNuevoPage } from './ProfesorNuevoPage'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'

vi.mock('../services/profesores', () => ({
  crearProfesor: vi.fn(),
}))

vi.mock('../services/usuarios', () => ({
  getUsuarios: vi.fn(),
}))

const usuario: Usuario = {
  id: 150,
  nombre: 'Martin Lopez',
  email: 'martin@example.com',
  perfil: 'Profesor',
  activo: true,
}

const datosProfesor = {
  usuarioId: 150,
  dni: '45678901',
  nombre: 'Martin',
  apellido: 'Lopez',
  email: 'martin@example.com',
  telefono: '2914567890',
  especialidad: 'Boxeo',
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/profesores/nuevo']}>
      <Routes>
        <Route path="/profesores/nuevo" element={<ProfesorNuevoPage />} />
        <Route path="/profesores" element={<h1>Listado de profesores</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function completarFormulario(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(
    await screen.findByLabelText(/^Usuario asociado/),
    '150',
  )

  await user.type(screen.getByLabelText(/^DNI/), datosProfesor.dni)

  await user.type(screen.getByLabelText(/^Nombre/), datosProfesor.nombre)

  await user.type(screen.getByLabelText(/^Apellido/), datosProfesor.apellido)

  await user.type(screen.getByLabelText(/^Teléfono/), datosProfesor.telefono)

  await user.type(
    screen.getByLabelText(/^Especialidad/),
    datosProfesor.especialidad,
  )
}

describe('ProfesorNuevoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(getUsuarios).mockResolvedValue({
      data: [usuario],
      meta: {
        page: 1,
        limit: 50,
        total: 1,
        totalPages: 1,
      },
    })

    vi.mocked(crearProfesor).mockResolvedValue({
      data: {
        id: 31,
        ...datosProfesor,
      },
    })
  })

  it('muestra un indicador mientras carga los usuarios', () => {
    vi.mocked(getUsuarios).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('consulta los usuarios con perfil Profesor', async () => {
    renderPage()

    await screen.findByLabelText(/^Usuario asociado/)

    expect(getUsuarios).toHaveBeenCalledWith(
      {
        page: 1,
        limit: 50,
        search: '',
        perfil: 'Profesor',
      },
      expect.any(AbortSignal),
    )
  })

  it('muestra los usuarios disponibles en el selector', async () => {
    renderPage()

    expect(
      await screen.findByRole('option', {
        name: 'Martin Lopez (martin@example.com)',
      }),
    ).toBeInTheDocument()
  })

  it('completa el email al seleccionar un usuario', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.selectOptions(
      await screen.findByLabelText(/^Usuario asociado/),
      '150',
    )

    expect(screen.getByLabelText(/^Email/)).toHaveValue('martin@example.com')
  })

  it('no permite guardar sin seleccionar un usuario', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Seleccioná un usuario válido.',
    )

    expect(crearProfesor).not.toHaveBeenCalled()
  })

  it('no permite guardar sin DNI', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.selectOptions(
      await screen.findByLabelText(/^Usuario asociado/),
      '150',
    )

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El DNI es obligatorio.',
    )

    expect(crearProfesor).not.toHaveBeenCalled()
  })

  it.each([
    [/^Nombre/, 'El nombre es obligatorio.'],
    [/^Apellido/, 'El apellido es obligatorio.'],
    [/^Email/, 'El email es obligatorio.'],
    [/^Especialidad/, 'La especialidad es obligatoria.'],
  ] as const)(
    'no permite guardar si falta el campo %s',
    async (campo, mensaje) => {
      const user = userEvent.setup()

      renderPage()

      await completarFormulario(user)
      await user.clear(screen.getByLabelText(campo))

      await user.click(screen.getByRole('button', { name: 'Guardar' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)

      expect(crearProfesor).not.toHaveBeenCalled()
    },
    15000,
  )

  it('no permite guardar con un email inválido', async () => {
    const user = userEvent.setup()

    renderPage()

    await completarFormulario(user)

    const email = screen.getByLabelText(/^Email/)

    await user.clear(email)
    await user.type(email, 'email-invalido')

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ingresá un email válido.',
    )

    expect(crearProfesor).not.toHaveBeenCalled()
  }, 15000)

  it('crea un profesor y regresa al listado', async () => {
    const user = userEvent.setup()

    renderPage()

    await completarFormulario(user)

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(crearProfesor).toHaveBeenCalledWith(datosProfesor)

    expect(crearProfesor).toHaveBeenCalledTimes(1)

    expect(
      await screen.findByRole('heading', {
        name: 'Listado de profesores',
      }),
    ).toBeInTheDocument()
  }, 15000)

  it('muestra un error cuando falla la creación', async () => {
    const user = userEvent.setup()

    vi.mocked(crearProfesor).mockRejectedValue(new Error('Error de conexión'))

    renderPage()

    await completarFormulario(user)

    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo crear el profesor.',
    )

    expect(screen.getByLabelText(/^Nombre/)).toHaveValue('Martin')
  }, 15000)

  it('muestra un mensaje cuando no hay usuarios', async () => {
    vi.mocked(getUsuarios).mockResolvedValue({
      data: [],
      meta: {
        page: 1,
        limit: 50,
        total: 0,
        totalPages: 0,
      },
    })

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay usuarios con perfil Profesor disponibles.',
    )
  })

  it('muestra un error cuando falla la carga de usuarios', async () => {
    vi.mocked(getUsuarios).mockRejectedValue(new Error('Error de conexión'))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron obtener los usuarios.',
    )
  })

  it('regresa al listado al cancelar sin guardar', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))

    expect(
      await screen.findByRole('heading', {
        name: 'Listado de profesores',
      }),
    ).toBeInTheDocument()

    expect(crearProfesor).not.toHaveBeenCalled()
  })

  it.each([
    'El usuario ya tiene un profesor asociado',
    'El DNI ya está registrado',
  ])(
    'muestra el error 409 del backend: %s',
    async (mensaje) => {
      const user = userEvent.setup()

      vi.mocked(crearProfesor).mockRejectedValue(new ApiError(mensaje, 409))

      renderPage()

      await completarFormulario(user)

      await user.click(screen.getByRole('button', { name: 'Guardar' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)

      expect(screen.getByLabelText(/^Nombre/)).toHaveValue('Martin')

      expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
    },
    15000,
  )
})
