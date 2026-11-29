import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { SessionProvider } from '../context/SessionProvider'
import { ApiError } from '../services/api'
import { solicitarRecuperacion } from '../services/auth'
import { saveSession } from '../services/session'
import { fakeToken } from '../test/tokens'

vi.mock('../services/auth', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  solicitarRecuperacion: vi.fn(),
}))

const CONFIRMACION =
  'Si el email está registrado, vas a recibir las instrucciones para recuperar la contraseña.'

function renderApp(path = '/recuperar-contrasena') {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SessionProvider>,
  )
}

beforeEach(() => {
  vi.mocked(solicitarRecuperacion).mockReset()
  vi.mocked(solicitarRecuperacion).mockResolvedValue(CONFIRMACION)
})

afterEach(() => localStorage.clear())

describe('RecuperarPasswordPage', () => {
  it('se abre desde el link del login', async () => {
    const user = userEvent.setup()
    renderApp('/login')

    await user.click(
      screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Recuperar contraseña' }),
    ).toBeInTheDocument()
  })

  it('valida el email antes de llamar al back', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(
      screen.getByRole('button', { name: 'Enviar instrucciones' }),
    )
    expect(screen.getByText('Ingresá tu email')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Email/), 'no-es-email')
    await user.click(
      screen.getByRole('button', { name: 'Enviar instrucciones' }),
    )
    expect(screen.getByText('Ingresá un email válido')).toBeInTheDocument()
    expect(solicitarRecuperacion).not.toHaveBeenCalled()
  })

  it('muestra la confirmación del back en lugar del formulario', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.type(screen.getByLabelText(/Email/), ' lucia@mail.com ')
    await user.click(
      screen.getByRole('button', { name: 'Enviar instrucciones' }),
    )

    expect(solicitarRecuperacion).toHaveBeenCalledWith('lucia@mail.com')
    expect(await screen.findByText(CONFIRMACION)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Email/)).toBeNull()
    expect(
      screen.getByRole('link', { name: 'Volver a iniciar sesión' }),
    ).toHaveAttribute('href', '/login')
  })

  it('muestra el error del back y deja reintentar', async () => {
    const user = userEvent.setup()
    vi.mocked(solicitarRecuperacion).mockRejectedValue(
      new ApiError('email no tiene un formato válido', 400),
    )
    renderApp()

    await user.type(screen.getByLabelText(/Email/), 'lucia@mail.com')
    await user.click(
      screen.getByRole('button', { name: 'Enviar instrucciones' }),
    )

    expect(
      await screen.findByText('email no tiene un formato válido'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toBeInTheDocument()
  })

  it('con sesión iniciada lleva a la página del perfil', () => {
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
    renderApp()

    expect(
      screen.queryByRole('heading', { name: 'Recuperar contraseña' }),
    ).toBeNull()
  })
})
