import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import { crearUsuario } from '../services/usuarios'
import { UsuarioNuevoPage } from './UsuarioNuevoPage'

vi.mock('../services/usuarios', () => ({ crearUsuario: vi.fn() }))

const juan: Usuario = {
  id: 131,
  nombre: 'Juan Gómez',
  email: 'juan@mail.com',
  perfil: 'Profesor',
  activo: true,
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/usuarios/nuevo']}>
      <Routes>
        <Route path="/usuarios/nuevo" element={<UsuarioNuevoPage />} />
        <Route path="/usuarios" element={<h1>Listado</h1>} />
        <Route path="/usuarios/:id" element={<h1>Detalle abierto</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function completar({
  nombre = 'Juan Gómez',
  email = 'juan@mail.com',
  password = 'clave1234',
  perfil = 'Profesor',
} = {}) {
  const user = userEvent.setup()
  if (nombre) await user.type(screen.getByLabelText(/Nombre/), nombre)
  if (email) await user.type(screen.getByLabelText(/Email/), email)
  if (password) await user.type(screen.getByLabelText(/Contraseña/), password)
  if (perfil) await user.selectOptions(screen.getByLabelText(/Perfil/), perfil)
  await user.click(screen.getByRole('button', { name: 'Crear usuario' }))
  return user
}

function errores() {
  return screen.getAllByRole('alert').map((e) => e.textContent)
}

beforeEach(() => {
  vi.mocked(crearUsuario).mockReset()
})

describe('UsuarioNuevoPage', () => {
  it('valida los campos obligatorios antes de llamar al back', async () => {
    renderPage()

    await completar({ nombre: '', email: '', password: '', perfil: '' })

    expect(errores()).toEqual(
      expect.arrayContaining([
        'Ingresá el nombre',
        'Ingresá el email',
        'Ingresá una contraseña',
        'Elegí un perfil',
      ]),
    )
    expect(crearUsuario).not.toHaveBeenCalled()
  })

  it('valida el formato del email y el largo de la contraseña', async () => {
    renderPage()

    await completar({ email: 'no-es-email', password: 'corta' })

    expect(errores()).toEqual(
      expect.arrayContaining([
        'Ingresá un email válido',
        'La contraseña debe tener al menos 8 caracteres',
      ]),
    )
    expect(crearUsuario).not.toHaveBeenCalled()
  })

  it('al guardar llama al POST y muestra la confirmación', async () => {
    vi.mocked(crearUsuario).mockResolvedValue(juan)
    renderPage()

    const user = await completar({ nombre: ' Juan Gómez ' })

    expect(crearUsuario).toHaveBeenCalledWith({
      nombre: 'Juan Gómez',
      email: 'juan@mail.com',
      password: 'clave1234',
      perfil: 'Profesor',
    })
    expect(
      await screen.findByText('Se creó el usuario Juan Gómez (Profesor).'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ver usuario' }))
    expect(
      screen.getByRole('heading', { name: 'Detalle abierto' }),
    ).toBeInTheDocument()
  })

  it('después de guardar permite cargar otro', async () => {
    vi.mocked(crearUsuario).mockResolvedValue(juan)
    renderPage()

    const user = await completar()
    await user.click(
      await screen.findByRole('button', { name: 'Nuevo usuario' }),
    )

    expect(screen.getByLabelText(/Nombre/)).toHaveValue('')
  })

  it('muestra el error del back y deja corregir', async () => {
    vi.mocked(crearUsuario).mockRejectedValue(
      new ApiError('Ya existe un usuario con ese email', 409),
    )
    renderPage()

    await completar()

    expect(
      await screen.findByText('Ya existe un usuario con ese email'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Juan Gómez')
  })

  it('Cancelar vuelve al listado', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByRole('heading', { name: 'Listado' })).toBeInTheDocument()
  })
})
