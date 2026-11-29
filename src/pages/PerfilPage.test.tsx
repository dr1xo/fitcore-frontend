import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { SessionProvider } from '../context/SessionProvider'
import { ApiError } from '../services/api'
import {
  actualizarMiPerfil,
  getMiPerfil,
  type MiPerfil,
} from '../services/auth'
import { loadSession, saveSession } from '../services/session'
import { fakeToken } from '../test/tokens'

vi.mock('../services/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  getMiPerfil: vi.fn(),
  actualizarMiPerfil: vi.fn(),
}))

const lucia: MiPerfil = {
  id: 11,
  nombre: 'Lucía Gómez',
  email: 'lucia@mail.com',
  perfil: 'Alumno',
  activo: true,
  alumnoId: 1,
}

function renderApp(path = '/perfil') {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SessionProvider>,
  )
}

function header() {
  return screen.getByRole('banner')
}

beforeEach(() => {
  vi.mocked(getMiPerfil).mockReset()
  vi.mocked(actualizarMiPerfil).mockReset()
  vi.mocked(getMiPerfil).mockResolvedValue(lucia)
  saveSession({
    token: fakeToken(),
    usuario: {
      id: 11,
      nombre: 'Lucía Gómez',
      email: 'lucia@mail.com',
      perfil: 'Alumno',
      activo: true,
    },
  })
})

afterEach(() => localStorage.clear())

describe('PerfilPage', () => {
  it('se abre desde el nombre del header', async () => {
    const user = userEvent.setup()
    renderApp('/mis-reservas')

    await user.click(
      within(header()).getByRole('link', { name: 'Lucía Gómez' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Mi perfil' }),
    ).toBeInTheDocument()
  })

  it('muestra los datos del usuario logueado en modo ver', async () => {
    renderApp()

    const nombre = await screen.findByLabelText(/Nombre/)
    expect(nombre).toHaveValue('Lucía Gómez')
    expect(nombre).toBeDisabled()
    expect(screen.getByLabelText(/Email/)).toHaveValue('lucia@mail.com')
    expect(
      within(screen.getByRole('main')).getByText('Alumno'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByText('Activo'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByText('Ficha de alumno #1'),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText(/Nueva contraseña/)).toBeNull()
  })

  it('guarda sin contraseña y actualiza el nombre del header', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarMiPerfil).mockResolvedValue({
      ...lucia,
      nombre: 'Lucía G.',
    })
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/Nombre/))
    await user.type(screen.getByLabelText(/Nombre/), ' Lucía G. ')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarMiPerfil).toHaveBeenCalledWith({
      nombre: 'Lucía G.',
      email: 'lucia@mail.com',
    })
    expect(
      await screen.findByText('Tus datos se actualizaron correctamente'),
    ).toBeInTheDocument()
    expect(
      within(header()).getByRole('link', { name: 'Lucía G.' }),
    ).toBeInTheDocument()
    expect(loadSession()?.usuario.nombre).toBe('Lucía G.')
  })

  it('manda la contraseña nueva solo si se escribe', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarMiPerfil).mockResolvedValue(lucia)
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.type(screen.getByLabelText(/Nueva contraseña/), 'nueva1234')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarMiPerfil).toHaveBeenCalledWith({
      nombre: 'Lucía Gómez',
      email: 'lucia@mail.com',
      password: 'nueva1234',
    })
  })

  it('valida antes de guardar y no llama al back', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/Nombre/))
    await user.type(screen.getByLabelText(/Nueva contraseña/), 'corta')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('Ingresá tu nombre')).toBeInTheDocument()
    expect(
      screen.getByText('La contraseña debe tener al menos 8 caracteres'),
    ).toBeInTheDocument()
    expect(actualizarMiPerfil).not.toHaveBeenCalled()
  })

  it('cancelar vuelve a los datos originales', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/Nombre/))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Lucía Gómez')
    expect(screen.getByLabelText(/Nombre/)).toBeDisabled()
  })

  it('muestra el error del back y no cambia el header', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarMiPerfil).mockRejectedValue(
      new ApiError('Ya existe un usuario con ese email', 409),
    )
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('Ya existe un usuario con ese email'),
    ).toBeInTheDocument()
    expect(
      within(header()).getByRole('link', { name: 'Lucía Gómez' }),
    ).toBeInTheDocument()
  })

  it('Administración también puede entrar a Mi perfil', async () => {
    saveSession({
      token: fakeToken(),
      usuario: {
        id: 1,
        nombre: 'Ana Pérez',
        email: 'admin@fitcore.com',
        perfil: 'Administración',
        activo: true,
      },
    })
    vi.mocked(getMiPerfil).mockResolvedValue({
      id: 1,
      nombre: 'Ana Pérez',
      email: 'admin@fitcore.com',
      perfil: 'Administración',
      activo: true,
    })
    renderApp()

    expect(await screen.findByLabelText(/Nombre/)).toHaveValue('Ana Pérez')
    expect(screen.queryByText(/Ficha de/)).toBeNull()
  })
})
