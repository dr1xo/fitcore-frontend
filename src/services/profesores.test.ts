import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiGet, apiRequest } from './api'
import {
  getProfesores,
  getProfesorPorId,
  actualizarProfesor,
  crearProfesor,
} from '../services/profesores'

vi.mock('./api', () => ({
  apiGet: vi.fn(),
  apiRequest: vi.fn(),
}))

describe('getProfesores', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('consulta el listado de profesores con paginado', async () => {
    await getProfesores({
      page: 1,
      limit: 10,
      search: '',
      especialidad: '',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10',
      undefined,
    )
  })

  it('permite cambiar la página y cantidad de registros', async () => {
    await getProfesores({
      page: 2,
      limit: 20,
      search: '',
      especialidad: '',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=2&limit=20',
      undefined,
    )
  })

  it('envía el parámetro de búsqueda', async () => {
    await getProfesores({
      page: 1,
      limit: 10,
      search: 'Romero',
      especialidad: '',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10&search=Romero',
      undefined,
    )
  })

  it('permite buscar por DNI', async () => {
    await getProfesores({
      page: 1,
      limit: 10,
      search: '29765432',
      especialidad: '',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10&search=29765432',
      undefined,
    )
  })

  it('envía el filtro por especialidad', async () => {
    await getProfesores({
      page: 1,
      limit: 10,
      search: '',
      especialidad: 'Cross training',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10&especialidad=Cross+training',
      undefined,
    )
  })

  it('combina la búsqueda y el filtro por especialidad', async () => {
    await getProfesores({
      page: 1,
      limit: 10,
      search: 'Lucas',
      especialidad: 'Funcional',
    })

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10&search=Lucas&especialidad=Funcional',
      undefined,
    )
  })

  it('permite cancelar la petición', async () => {
    const controller = new AbortController()

    await getProfesores(
      {
        page: 1,
        limit: 10,
        search: '',
        especialidad: '',
      },
      controller.signal,
    )

    expect(apiGet).toHaveBeenCalledWith(
      '/profesores?page=1&limit=10',
      controller.signal,
    )
  })
})

describe('getProfesorPorId', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('consulta el detalle de un profesor por ID', async () => {
    await getProfesorPorId(7)

    expect(apiGet).toHaveBeenCalledWith('/profesores/7', undefined)
  })

  it('permite cancelar la petición del detalle', async () => {
    const controller = new AbortController()

    await getProfesorPorId(7, controller.signal)

    expect(apiGet).toHaveBeenCalledWith('/profesores/7', controller.signal)
  })
})

describe('actualizarProfesor', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  const datos = {
    usuarioId: 107,
    dni: '29765432',
    nombre: 'Lucas',
    apellido: 'Romero',
    email: 'lucas@example.com',
    telefono: '2914567890',
    especialidad: 'Funcional',
  }

  it('actualiza los datos de un profesor mediante PUT', async () => {
    await actualizarProfesor(7, datos)

    expect(apiRequest).toHaveBeenCalledWith('/profesores/7', {
      method: 'PUT',
      body: datos,
    })
  })
})

describe('crearProfesor', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  const datos = {
    usuarioId: 150,
    dni: '45678901',
    nombre: 'Martin',
    apellido: 'Lopez',
    email: 'martin@example.com',
    telefono: '2914567890',
    especialidad: 'Boxeo',
  }

  it('crea un profesor mediante POST', async () => {
    await crearProfesor(datos)

    expect(apiRequest).toHaveBeenCalledWith('/profesores', {
      method: 'POST',
      body: datos,
    })
  })

  it('devuelve el profesor creado', async () => {
    const respuesta = {
      data: {
        id: 31,
        ...datos,
      },
    }

    vi.mocked(apiRequest).mockResolvedValue(respuesta)

    expect(await crearProfesor(datos)).toEqual(respuesta)
  })

  it('propaga el error cuando falla la creación', async () => {
    vi.mocked(apiRequest).mockRejectedValue(
      new Error('El usuario ya tiene un profesor asociado'),
    )

    await expect(crearProfesor(datos)).rejects.toThrow(
      'El usuario ya tiene un profesor asociado',
    )
  })
})
