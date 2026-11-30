import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../hooks/useProfile'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import {
  actualizarUsuario,
  cambiarPerfil,
  getUsuario,
} from '../services/usuarios'
import { UsuarioDetallePage } from './UsuarioDetallePage'

vi.mock('../services/usuarios', () => ({
  getUsuario: vi.fn(),
  actualizarUsuario: vi.fn(),
  cambiarPerfil: vi.fn(),
}))
vi.mock('../hooks/useProfile', () => ({
  useProfile: vi.fn(),
}))

const lucia: Usuario = {
  id: 11,
  nombre: 'Lucía Gómez',
  email: 'lucia@mail.com',
  perfil: 'Alumno',
  activo: true,
}

function renderPage(id = '11') {
  return render(
    <MemoryRouter initialEntries={[`/usuarios/${id}`]}>
      <Routes>
        <Route path="/usuarios/:id" element={<UsuarioDetallePage />} />
        <Route path="/usuarios" element={<h1>Listado</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.mocked(getUsuario).mockReset()
  vi.mocked(actualizarUsuario).mockReset()
  vi.mocked(cambiarPerfil).mockReset()
  vi.mocked(getUsuario).mockResolvedValue(lucia)
  vi.mocked(useProfile).mockReturnValue({ profile: 'administracion' })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function bloquePerfil() {
  return screen
    .getByRole('heading', { name: 'Perfil y permisos' })
    .closest('section') as HTMLElement
}

describe('UsuarioDetallePage', () => {
  it('carga los datos por id y los muestra en modo ver (deshabilitados)', async () => {
    renderPage()

    const nombre = await screen.findByLabelText(/Nombre/)
    expect(getUsuario).toHaveBeenCalledWith('11', expect.any(AbortSignal))
    expect(nombre).toHaveValue('Lucía Gómez')
    expect(nombre).toBeDisabled()
    expect(screen.getByLabelText(/Email/)).toHaveValue('lucia@mail.com')
    expect(screen.getByLabelText(/^Perfil/)).toHaveValue('Alumno')
    expect(screen.getByLabelText(/Estado/)).toHaveValue('true')
    expect(screen.getByLabelText('ID')).toHaveValue('11')
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
  })

  it('al editar y guardar llama a PUT con los datos y vuelve a modo ver', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarUsuario).mockResolvedValue({
      ...lucia,
      nombre: 'Lucía G.',
      activo: false,
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const nombre = screen.getByLabelText(/Nombre/)
    expect(nombre).toBeEnabled()

    await user.clear(nombre)
    await user.type(nombre, '  Lucía G. ')
    await user.selectOptions(screen.getByLabelText(/Estado/), 'false')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(actualizarUsuario).toHaveBeenCalledWith(11, {
      nombre: 'Lucía G.',
      email: 'lucia@mail.com',
      perfil: 'Alumno',
      activo: false,
    })
    expect(
      await screen.findByText('Usuario actualizado correctamente'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre/)).toBeDisabled()
    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Lucía G.')
  })

  it('valida antes de guardar y no llama al back', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/Nombre/))
    await user.clear(screen.getByLabelText(/Email/))
    await user.type(screen.getByLabelText(/Email/), 'no-es-email')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('Ingresá el nombre')).toBeInTheDocument()
    expect(screen.getByText('Ingresá un email válido')).toBeInTheDocument()
    expect(actualizarUsuario).not.toHaveBeenCalled()
  })

  it('cancelar vuelve a los datos originales', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText(/Nombre/))
    await user.type(screen.getByLabelText(/Nombre/), 'Otro nombre')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Lucía Gómez')
    expect(screen.getByLabelText(/Nombre/)).toBeDisabled()
  })

  it('muestra el error del back al guardar y sigue en modo editar', async () => {
    const user = userEvent.setup()
    vi.mocked(actualizarUsuario).mockRejectedValue(
      new ApiError('Ya existe un usuario con ese email', 409),
    )
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(
      await screen.findByText('Ya existe un usuario con ese email'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre/)).toBeEnabled()
  })

  it('muestra el error si el usuario no existe', async () => {
    vi.mocked(getUsuario).mockRejectedValue(
      new ApiError('Usuario no encontrado', 404),
    )
    renderPage('999')

    expect(await screen.findByText('Usuario no encontrado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('el botón Volver al listado vuelve a /usuarios', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', { name: 'Volver al listado' }),
    )

    expect(screen.getByRole('heading', { name: 'Listado' })).toBeInTheDocument()
  })

  it('el perfil no se puede cambiar desde el formulario Editar', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))

    expect(screen.getByLabelText(/^Perfil/)).toBeDisabled()
  })
})

describe('Perfil y permisos', () => {
  it('solo se muestra a Administración', async () => {
    vi.mocked(useProfile).mockReturnValue({ profile: 'profesor' })
    renderPage()
    await screen.findByLabelText(/Nombre/)

    expect(
      screen.queryByRole('heading', { name: 'Perfil y permisos' }),
    ).toBeNull()
  })

  it('el botón se habilita solo al elegir un perfil distinto', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('heading', { name: 'Perfil y permisos' })
    const boton = within(bloquePerfil()).getByRole('button', {
      name: 'Cambiar perfil',
    })

    expect(boton).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Nuevo perfil'), 'Profesor')
    expect(boton).toBeEnabled()
  })

  it('pide confirmación y, si acepta, llama al PATCH y muestra el perfil nuevo', async () => {
    const user = userEvent.setup()
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(cambiarPerfil).mockResolvedValue({ ...lucia, perfil: 'Profesor' })
    renderPage()
    await screen.findByRole('heading', { name: 'Perfil y permisos' })

    await user.selectOptions(screen.getByLabelText('Nuevo perfil'), 'Profesor')
    await user.click(
      within(bloquePerfil()).getByRole('button', { name: 'Cambiar perfil' }),
    )

    expect(confirmar).toHaveBeenCalledWith(
      '¿Cambiar el perfil de Lucía Gómez de Alumno a Profesor? Esto cambia lo que puede ver y hacer en el sistema.',
    )
    expect(cambiarPerfil).toHaveBeenCalledWith(11, 'Profesor')
    expect(
      await screen.findByText('Perfil actualizado correctamente'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^Perfil/)).toHaveValue('Profesor')
    expect(
      within(bloquePerfil()).getByRole('button', { name: 'Cambiar perfil' }),
    ).toBeDisabled()
  })

  it('si no confirma, no cambia nada', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderPage()
    await screen.findByRole('heading', { name: 'Perfil y permisos' })

    await user.selectOptions(screen.getByLabelText('Nuevo perfil'), 'Profesor')
    await user.click(
      within(bloquePerfil()).getByRole('button', { name: 'Cambiar perfil' }),
    )

    expect(cambiarPerfil).not.toHaveBeenCalled()
  })

  it('muestra el error del back', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(cambiarPerfil).mockRejectedValue(
      new ApiError('No podés quitarte el perfil de Administración', 409),
    )
    renderPage()
    await screen.findByRole('heading', { name: 'Perfil y permisos' })

    await user.selectOptions(screen.getByLabelText('Nuevo perfil'), 'Profesor')
    await user.click(
      within(bloquePerfil()).getByRole('button', { name: 'Cambiar perfil' }),
    )

    expect(
      await screen.findByText('No podés quitarte el perfil de Administración'),
    ).toBeInTheDocument()
  })
})
