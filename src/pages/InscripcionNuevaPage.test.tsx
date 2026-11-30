import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Clase } from '../models/clase'
import type { Inscripcion } from '../models/inscripcion'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getClases } from '../services/clases'
import { crearInscripcion } from '../services/inscripciones'
import type { Alumno } from '../types/alumno'
import { InscripcionNuevaPage } from './InscripcionNuevaPage'

vi.mock('../services/alumnos', () => ({ getAlumnos: vi.fn() }))
vi.mock('../services/clases', () => ({ getClases: vi.fn() }))
vi.mock('../services/inscripciones', () => ({ crearInscripcion: vi.fn() }))

function alumno(id: number, nombre: string, apellido: string): Alumno {
  return {
    id,
    usuarioId: id + 10,
    dni: String(id),
    nombre,
    apellido,
    email: `${nombre}@mail.com`,
    telefono: '',
    fechaAlta: '2024-01-01',
    estado: 'activo',
  }
}

function clase(id: number, nombre: string, disponibles: number): Clase {
  return {
    id,
    nombre,
    tipo: 'Funcional',
    cupoMaximo: 20,
    cuposOcupados: 20 - disponibles,
    cuposDisponibles: disponibles,
    profesor: { id: 1, nombre: 'Juan', apellido: 'Pérez' },
  }
}

function pagina<T>(data: T[]) {
  return {
    data,
    meta: { page: 1, limit: 100, total: data.length, totalPages: 1 },
  }
}

const inscripcion: Inscripcion = {
  id: 305,
  alumno: { id: 1, nombre: 'Lucía', apellido: 'Gómez' },
  clase: { id: 3, nombre: 'Yoga tarde' },
  fechaInscripcion: '2026-11-30',
  estado: 'activa',
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/inscripciones/nueva']}>
      <Routes>
        <Route path="/inscripciones/nueva" element={<InscripcionNuevaPage />} />
        <Route path="/inscripciones" element={<h1>Listado</h1>} />
        <Route path="/inscripciones/:id" element={<h1>Detalle abierto</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function completar(alumnoId: string, claseId: string) {
  const user = userEvent.setup()
  await user.selectOptions(await screen.findByLabelText(/Alumno/), alumnoId)
  await user.selectOptions(screen.getByLabelText(/Clase/), claseId)
  await user.click(screen.getByRole('button', { name: 'Inscribir' }))
  return user
}

beforeEach(() => {
  vi.mocked(getAlumnos).mockReset()
  vi.mocked(getClases).mockReset()
  vi.mocked(crearInscripcion).mockReset()
  vi.mocked(getAlumnos).mockResolvedValue(
    pagina([alumno(2, 'Martín', 'Fernández'), alumno(1, 'Lucía', 'Gómez')]),
  )
  vi.mocked(getClases).mockResolvedValue(
    pagina([clase(3, 'Yoga tarde', 8), clase(4, 'Spinning noche', 0)]),
  )
})

describe('InscripcionNuevaPage', () => {
  it('carga solo alumnos activos y deshabilita las clases sin cupo', async () => {
    renderPage()

    const alumnos = await screen.findByLabelText(/Alumno/)
    expect(getAlumnos).toHaveBeenCalledWith(
      { page: 1, limit: 100, search: '', estado: 'activo' },
      expect.any(AbortSignal),
    )
    expect(
      within(alumnos).getByRole('option', { name: 'Fernández, Martín' }),
    ).toBeInTheDocument()

    const clases = screen.getByLabelText(/Clase/)
    expect(
      within(clases).getByRole('option', {
        name: 'Yoga tarde (8 de 20 cupos)',
      }),
    ).toBeEnabled()
    expect(
      within(clases).getByRole('option', { name: 'Spinning noche (sin cupo)' }),
    ).toBeDisabled()
  })

  it('valida que se elijan alumno y clase antes de llamar al back', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Inscribir' }))

    // Los mensajes de error se muestran como alertas debajo de cada campo.
    const errores = screen.getAllByRole('alert').map((e) => e.textContent)
    expect(errores).toContain('Elegí un alumno')
    expect(errores).toContain('Elegí una clase')
    expect(crearInscripcion).not.toHaveBeenCalled()
  })

  it('al guardar llama al POST y muestra la confirmación', async () => {
    vi.mocked(crearInscripcion).mockResolvedValue({
      inscripcion,
      reactivada: false,
    })
    renderPage()

    const user = await completar('1', '3')

    expect(crearInscripcion).toHaveBeenCalledWith(1, 3)
    expect(
      await screen.findByText('Se inscribió a Lucía Gómez en Yoga tarde.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ver inscripción' }))
    expect(
      screen.getByRole('heading', { name: 'Detalle abierto' }),
    ).toBeInTheDocument()
  })

  it('avisa cuando se reactivó una inscripción cancelada', async () => {
    vi.mocked(crearInscripcion).mockResolvedValue({
      inscripcion,
      reactivada: true,
    })
    renderPage()

    await completar('1', '3')

    expect(
      await screen.findByText(
        'Se reactivó la inscripción de Lucía Gómez en Yoga tarde.',
      ),
    ).toBeInTheDocument()
  })

  it('después de guardar permite cargar otra', async () => {
    vi.mocked(crearInscripcion).mockResolvedValue({
      inscripcion,
      reactivada: false,
    })
    renderPage()

    const user = await completar('1', '3')
    await user.click(
      await screen.findByRole('button', { name: 'Nueva inscripción' }),
    )

    expect(await screen.findByLabelText(/Alumno/)).toHaveValue('')
    // Vuelve a pedir las clases, porque los cupos cambiaron.
    expect(getClases).toHaveBeenCalledTimes(2)
  })

  it('muestra el error del back y deja corregir', async () => {
    vi.mocked(crearInscripcion).mockRejectedValue(
      new ApiError(
        'El alumno ya tiene una inscripción activa en esa clase',
        409,
      ),
    )
    renderPage()

    await completar('1', '3')

    expect(
      await screen.findByText(
        'El alumno ya tiene una inscripción activa en esa clase',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Inscribir' })).toBeEnabled()
  })

  it('muestra un error si no se pueden cargar alumnos y clases', async () => {
    vi.mocked(getClases).mockRejectedValue(new Error('sin conexión'))
    renderPage()

    expect(
      await screen.findByText(
        'No se pudieron cargar los alumnos y las clases.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Inscribir' })).toBeNull()
  })

  it('Cancelar vuelve al listado', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))

    expect(screen.getByRole('heading', { name: 'Listado' })).toBeInTheDocument()
  })
})
