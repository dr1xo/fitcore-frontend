import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import { getUsuarios } from '../services/usuarios'
import { UsuariosPage } from './UsuariosPage'

vi.mock('../services/usuarios', () => ({
  getUsuarios: vi.fn(),
}))

const usuarios: Usuario[] = [
  {
    id: 1,
    nombre: 'Ana Pérez',
    email: 'admin@fitcore.com',
    perfil: 'Administración',
    activo: true,
  },
  {
    id: 13,
    nombre: 'Sofía Rodríguez',
    email: 'sofia@mail.com',
    perfil: 'Alumno',
    activo: false,
  },
]

function pagina(data: Usuario[], total = data.length, limit = 10) {
  return {
    data,
    meta: { page: 1, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/usuarios']}>
      <Routes>
        <Route path="/usuarios" element={<UsuariosPage />} />
        <Route path="/usuarios/:id" element={<h1>Detalle abierto</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

function ultimaConsulta() {
  const llamadas = vi.mocked(getUsuarios).mock.calls
  return llamadas[llamadas.length - 1][0]
}

beforeEach(() => {
  vi.mocked(getUsuarios).mockReset()
  vi.mocked(getUsuarios).mockResolvedValue(pagina(usuarios))
})

describe('UsuariosPage', () => {
  it('muestra nombre, email, perfil y estado de cada usuario', async () => {
    renderPage()

    await screen.findByText('Ana Pérez')
    const filas = screen.getAllByRole('row')
    expect(within(filas[1]).getByText('admin@fitcore.com')).toBeInTheDocument()
    expect(within(filas[1]).getByText('Administración')).toBeInTheDocument()
    expect(within(filas[1]).getByText('Activo')).toBeInTheDocument()
    expect(within(filas[2]).getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getByText('Mostrando 1–2 de 2')).toBeInTheDocument()
    expect(ultimaConsulta()).toEqual({
      page: 1,
      limit: 10,
      search: '',
      perfil: '',
    })
  })

  it('busca por nombre o email cuando se termina de escribir', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Ana Pérez')

    await user.type(screen.getByLabelText('Nombre o email'), '  pérez ')

    await waitFor(() =>
      expect(ultimaConsulta()).toMatchObject({ search: 'pérez', page: 1 }),
    )
  })

  it('filtra por perfil', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Ana Pérez')

    await user.selectOptions(screen.getByLabelText('Perfil'), 'Alumno')

    expect(ultimaConsulta()).toMatchObject({ perfil: 'Alumno', page: 1 })
  })

  it('cambia de página y de cantidad de registros por página', async () => {
    const user = userEvent.setup()
    vi.mocked(getUsuarios).mockResolvedValue(pagina(usuarios, 63))
    renderPage()
    await screen.findByText('Ana Pérez')

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(ultimaConsulta()).toMatchObject({ page: 2 })

    await screen.findByText('Ana Pérez')
    await user.selectOptions(
      screen.getByLabelText('Registros por página'),
      '50',
    )
    expect(ultimaConsulta()).toMatchObject({ limit: 50, page: 1 })
  })

  it('al hacer click en una fila va al detalle del usuario', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByText('Sofía Rodríguez'))

    expect(
      screen.getByRole('heading', { name: 'Detalle abierto' }),
    ).toBeInTheDocument()
  })

  it('muestra un mensaje si no hay usuarios', async () => {
    vi.mocked(getUsuarios).mockResolvedValue(pagina([]))
    renderPage()

    expect(
      await screen.findByText('No se encontraron usuarios.'),
    ).toBeInTheDocument()
  })

  it('muestra el error del servidor', async () => {
    vi.mocked(getUsuarios).mockRejectedValue(
      new ApiError('No tenés permiso para realizar esta acción', 403),
    )
    renderPage()

    expect(
      await screen.findByText('No tenés permiso para realizar esta acción'),
    ).toBeInTheDocument()
  })
})
