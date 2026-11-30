import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SessionContext,
  type SessionContextValue,
} from '../context/SessionContext'
import { ApiError } from '../services/api'
import { LoginPage } from './LoginPage'

// Test de componente: LoginPage sola, con una sesión de mentira
// (sin rutas protegidas ni back). El recorrido completo está en AuthPages.test.tsx.
const login = vi.fn<SessionContextValue['login']>()

const sesion: SessionContextValue = {
  usuario: null,
  token: null,
  login,
  register: vi.fn(),
  logout: vi.fn(),
  actualizarUsuario: vi.fn(),
}

function renderLogin() {
  return render(
    <SessionContext.Provider value={sesion}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<h1>Pantalla de registro</h1>} />
          <Route
            path="/recuperar-contrasena"
            element={<h1>Pantalla de recuperar contraseña</h1>}
          />
        </Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

function campoEmail() {
  return screen.getByLabelText(/Email/)
}

function campoPassword() {
  return screen.getByLabelText(/Contraseña/)
}

async function completar(email: string, password: string) {
  const user = userEvent.setup()
  if (email) await user.type(campoEmail(), email)
  if (password) await user.type(campoPassword(), password)
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
  return user
}

beforeEach(() => {
  login.mockReset()
})

describe('LoginPage', () => {
  it('muestra el formulario con email, contraseña oculta, botón y links', () => {
    renderLogin()

    expect(
      screen.getByRole('heading', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument()
    expect(campoEmail()).toHaveAttribute('type', 'email')
    expect(campoPassword()).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled()
    expect(
      screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }),
    ).toHaveAttribute('href', '/recuperar-contrasena')
    expect(screen.getByRole('link', { name: 'Registrate' })).toHaveAttribute(
      'href',
      '/registro',
    )
  })

  it('si se envía vacío muestra los dos errores y no llama a login', async () => {
    renderLogin()

    await completar('', '')

    expect(screen.getByText('Ingresá tu email')).toBeInTheDocument()
    expect(screen.getByText('Ingresá tu contraseña')).toBeInTheDocument()
    expect(campoEmail()).toHaveAttribute('aria-invalid', 'true')
    expect(campoPassword()).toHaveAttribute('aria-invalid', 'true')
    expect(login).not.toHaveBeenCalled()
  })

  it('avisa si el email no tiene un formato válido', async () => {
    renderLogin()

    await completar('lucia', 'secreto123')

    expect(screen.getByText('Ingresá un email válido')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('muestra el error al salir del campo y lo saca al corregirlo', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.click(campoEmail())
    await user.tab()
    expect(screen.getByText('Ingresá tu email')).toBeInTheDocument()

    await user.type(campoEmail(), 'lucia@mail.com')
    expect(screen.queryByText('Ingresá tu email')).not.toBeInTheDocument()
    expect(campoEmail()).not.toHaveAttribute('aria-invalid')
  })

  it('con datos válidos llama a login con el email sin espacios', async () => {
    login.mockResolvedValue()
    renderLogin()

    await completar('  admin@fitcore.com  ', 'secreto123')

    expect(login).toHaveBeenCalledTimes(1)
    expect(login).toHaveBeenCalledWith('admin@fitcore.com', 'secreto123')
  })

  it('deshabilita el botón mientras espera la respuesta', async () => {
    let terminar: () => void = () => {}
    login.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          terminar = resolve
        }),
    )
    renderLogin()

    await completar('admin@fitcore.com', 'secreto123')

    const boton = screen.getByRole('button', { name: 'Ingresar' })
    expect(boton).toBeDisabled()
    expect(boton).toHaveAttribute('aria-busy', 'true')

    terminar()
    expect(
      await screen.findByRole('button', { name: 'Ingresar' }),
    ).toBeEnabled()
  })

  it('muestra el mensaje del back y lo saca al volver a escribir', async () => {
    login.mockRejectedValue(new ApiError('Email o contraseña incorrectos', 401))
    renderLogin()

    const user = await completar('lucia.gomez88@gmail.com', 'otra-clave')

    expect(
      await screen.findByText('Email o contraseña incorrectos'),
    ).toBeInTheDocument()

    await user.type(campoPassword(), 'x')
    expect(
      screen.queryByText('Email o contraseña incorrectos'),
    ).not.toBeInTheDocument()
  })

  it('el link "¿Olvidaste tu contraseña?" lleva a recuperar contraseña', async () => {
    renderLogin()

    await userEvent
      .setup()
      .click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }))

    expect(
      screen.getByRole('heading', { name: 'Pantalla de recuperar contraseña' }),
    ).toBeInTheDocument()
  })

  it('el link "Registrate" lleva al registro', async () => {
    renderLogin()

    await userEvent
      .setup()
      .click(screen.getByRole('link', { name: 'Registrate' }))

    expect(
      screen.getByRole('heading', { name: 'Pantalla de registro' }),
    ).toBeInTheDocument()
  })
})
