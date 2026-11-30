import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import type { Clase } from '../models/clase'
import type { Inscripcion } from '../models/inscripcion'
import { getMiPerfil } from '../services/auth'
import { getClases } from '../services/clases'
import {
  getInscripciones,
  inscribirse,
} from '../services/inscripciones'
import { ClasesDisponiblesPage } from './ClasesDisponiblesPage'

vi.mock('../services/auth', () => ({
  getMiPerfil: vi.fn(),
}))

vi.mock('../services/clases', () => ({
  getClases: vi.fn(),
}))

vi.mock('../services/inscripciones', () => ({
  getInscripciones: vi.fn(),
  inscribirse: vi.fn(),
}))

function crearClase(
  id: number,
  nombre: string,
  disponibles: number,
): Clase {
  return {
    id,
    nombre,
    tipo: 'Funcional',
    cupoMaximo: 20,
    cuposOcupados: 20 - disponibles,
    cuposDisponibles: disponibles,
    profesor: {
      id: 1,
      nombre: 'Federico',
      apellido: 'Martínez',
    },
  }
}

function pagina<T>(data: T[]) {
  return {
    data,
    meta: {
      page: 1,
      limit: 10,
      total: data.length,
      totalPages: 1,
    },
  }
}

async function obtenerFila(nombre: string): Promise<HTMLElement> {
  const celda = await screen.findByText(nombre)
  const fila = celda.closest('tr')

  if (!fila) {
    throw new Error(`No se encontró la fila de ${nombre}`)
  }

  return fila
}

beforeEach(() => {
  vi.resetAllMocks()

  vi.mocked(getMiPerfil).mockResolvedValue({
    id: 11,
    nombre: 'Lucía Gómez',
    email: 'lucia@mail.com',
    perfil: 'Alumno',
    activo: true,
    alumnoId: 7,
  })

  vi.mocked(getClases).mockResolvedValue(
    pagina([crearClase(1, 'Funcional mañana', 5)]),
  )

  vi.mocked(getInscripciones).mockResolvedValue(
    pagina<Inscripcion>([]),
  )
})

afterEach(() => {
  cleanup()
})

describe('TUP-60: información de la clase y sus cupos', () => {
  it('muestra nombre, tipo, profesor y cupos disponibles', async () => {
    render(<ClasesDisponiblesPage />)

    const fila = await obtenerFila('Funcional mañana')

    expect(
      within(fila).getByText('Funcional mañana'),
    ).toBeInTheDocument()

    expect(
      within(fila).getByText('Funcional'),
    ).toBeInTheDocument()

    expect(
      within(fila).getByText('Federico Martínez'),
    ).toBeInTheDocument()

    expect(
      within(fila).getByText('5 de 20'),
    ).toBeInTheDocument()
  })

  it('muestra cero cupos cuando la clase está completa', async () => {
    vi.mocked(getClases).mockResolvedValue(
      pagina([crearClase(2, 'Spinning completo', 0)]),
    )

    render(<ClasesDisponiblesPage />)

    const fila = await obtenerFila('Spinning completo')

    expect(
      within(fila).getByText('0 de 20'),
    ).toBeInTheDocument()
  })

  it('muestra el cupo correspondiente a cada clase sin mezclarlos', async () => {
    vi.mocked(getClases).mockResolvedValue(
      pagina([
        crearClase(1, 'Funcional mañana', 1),
        crearClase(2, 'Spinning completo', 0),
        crearClase(3, 'Yoga tarde', 20),
      ]),
    )

    render(<ClasesDisponiblesPage />)

    expect(
      within(await obtenerFila('Funcional mañana')).getByText(
        '1 de 20',
      ),
    ).toBeInTheDocument()

    expect(
      within(await obtenerFila('Spinning completo')).getByText(
        '0 de 20',
      ),
    ).toBeInTheDocument()

    expect(
      within(await obtenerFila('Yoga tarde')).getByText(
        '20 de 20',
      ),
    ).toBeInTheDocument()
  })
})

describe('TUP-72: botón de inscripción según cupo', () => {
  it('bloquea la inscripción sin cupo y no llama al servicio', async () => {
    const user = userEvent.setup()

    vi.mocked(getClases).mockResolvedValue(
      pagina([crearClase(2, 'Spinning completo', 0)]),
    )

    render(<ClasesDisponiblesPage />)

    const fila = await obtenerFila('Spinning completo')
    const boton = within(fila).getByRole('button', {
      name: 'Sin cupo',
    })

    expect(boton).toBeDisabled()
    expect(
      within(fila).queryByRole('button', {
        name: 'Inscribirme',
      }),
    ).not.toBeInTheDocument()

    await user.click(boton)

    expect(inscribirse).not.toHaveBeenCalled()
  })

  it('permite ocupar el último cupo y actualiza el listado', async () => {
    const user = userEvent.setup()

    const claseDisponible = crearClase(
      1,
      'Funcional último cupo',
      1,
    )

    const claseCompleta = {
      ...claseDisponible,
      cuposOcupados: 20,
      cuposDisponibles: 0,
    }

    const nuevaInscripcion: Inscripcion = {
      id: 51,
      alumno: {
        id: 7,
        nombre: 'Lucía',
        apellido: 'Gómez',
      },
      clase: {
        id: 1,
        nombre: 'Funcional último cupo',
      },
      fechaInscripcion: '2026-11-30',
      estado: 'activa',
    }

    vi.mocked(getClases)
      .mockResolvedValueOnce(pagina([claseDisponible]))
      .mockResolvedValue(pagina([claseCompleta]))

    vi.mocked(getInscripciones)
      .mockResolvedValueOnce(pagina<Inscripcion>([]))
      .mockResolvedValue(pagina([nuevaInscripcion]))

    vi.mocked(inscribirse).mockResolvedValue(nuevaInscripcion)

    render(<ClasesDisponiblesPage />)

    const fila = await obtenerFila('Funcional último cupo')
    const boton = within(fila).getByRole('button', {
      name: 'Inscribirme',
    })

    await waitFor(() => {
      expect(boton).toBeEnabled()
    })

    await user.click(boton)

    expect(inscribirse).toHaveBeenCalledTimes(1)
    expect(inscribirse).toHaveBeenCalledWith(7, 1)

    expect(
      await screen.findByText(
        'Te inscribiste a Funcional último cupo.',
      ),
    ).toBeInTheDocument()

    const filaActualizada = await obtenerFila(
      'Funcional último cupo',
    )

    expect(
      await within(filaActualizada).findByText('0 de 20'),
    ).toBeInTheDocument()

    expect(
      await within(filaActualizada).findByRole('button', {
        name: 'Inscripto',
      }),
    ).toBeDisabled()
  })

  it('bloquea una inscripción activa aunque todavía queden cupos', async () => {
    const user = userEvent.setup()

    vi.mocked(getInscripciones).mockResolvedValue(
      pagina<Inscripcion>([
        {
          id: 50,
          alumno: {
            id: 7,
            nombre: 'Lucía',
            apellido: 'Gómez',
          },
          clase: {
            id: 1,
            nombre: 'Funcional mañana',
          },
          fechaInscripcion: '2026-11-29',
          estado: 'activa',
        },
      ]),
    )

    render(<ClasesDisponiblesPage />)

    const fila = await obtenerFila('Funcional mañana')

    expect(
      within(fila).getByText('5 de 20'),
    ).toBeInTheDocument()

    const boton = await within(fila).findByRole('button', {
      name: 'Inscripto',
    })

    expect(boton).toBeDisabled()

    await user.click(boton)

    expect(inscribirse).not.toHaveBeenCalled()
  })
})