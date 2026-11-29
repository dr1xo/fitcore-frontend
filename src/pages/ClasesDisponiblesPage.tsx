import { useEffect, useState } from 'react'
import { Alert, Button, Pagination, Spinner } from '../components/ui'
import type { Clase } from '../models/clase'
import { ApiError } from '../services/api'
import { getMiPerfil } from '../services/auth'
import { getClases } from '../services/clases'
import { getInscripciones, inscribirse } from '../services/inscripciones'
import type { PaginatedResponse } from '../types/api'
import './AlumnoClasesPage.css'

const PAGE_SIZES = [5, 10, 20, 50]

const COLUMNS = ['Clase', 'Tipo', 'Profesor', 'Cupos disponibles', '']

type Query = { page: number; limit: number }

type Result =
  | { key: string; response: PaginatedResponse<Clase> }
  | { key: string; error: string }

function mensajeDeError(error: unknown, otroError: string): string {
  return error instanceof ApiError ? error.message : otroError
}

// Perfil Alumno: clases del gimnasio, con la opción de inscribirse a las que tienen cupo.
export function ClasesDisponiblesPage() {
  const [query, setQuery] = useState<Query>({ page: 1, limit: PAGE_SIZES[1] })
  const [result, setResult] = useState<Result | null>(null)
  // Se incrementa para volver a pedir los datos después de inscribirse.
  const [version, setVersion] = useState(0)

  const [alumnoId, setAlumnoId] = useState<number | null>(null)
  const [inscripto, setInscripto] = useState<Set<number>>(new Set())
  const [errorAlumno, setErrorAlumno] = useState<string | null>(null)

  const [enviando, setEnviando] = useState<number | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)

  // Quién es el alumno y a qué clases ya está inscripto.
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getMiPerfil(controller.signal),
      getInscripciones(
        { page: 1, limit: 100, alumnoId: '', claseId: '', fecha: '' },
        controller.signal,
      ),
    ])
      .then(([perfil, respuesta]) => {
        if (perfil.alumnoId === undefined) {
          setErrorAlumno(
            'Tu usuario no tiene una ficha de alumno asociada, así que no podés inscribirte.',
          )
          return
        }
        setAlumnoId(perfil.alumnoId)
        setInscripto(
          new Set(
            respuesta.data
              .filter((inscripcion) => inscripcion.estado === 'activa')
              .map((inscripcion) => inscripcion.clase.id),
          ),
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setErrorAlumno(
          mensajeDeError(error, 'No se pudieron cargar tus inscripciones.'),
        )
      })

    return () => controller.abort()
  }, [version])

  // Clases, página por página.
  useEffect(() => {
    const controller = new AbortController()
    const key = JSON.stringify({ query, version })

    getClases({ ...query, sortBy: 'nombre' }, controller.signal)
      .then((response) => setResult({ key, response }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResult({
          key,
          error: mensajeDeError(error, 'No se pudo conectar con el servidor.'),
        })
      })

    return () => controller.abort()
  }, [query, version])

  const key = JSON.stringify({ query, version })
  const loading = result === null || result.key !== key
  const response =
    !loading && result && 'response' in result ? result.response : null
  const error = !loading && result && 'error' in result ? result.error : null

  const clases = response?.data ?? []
  const meta = response?.meta
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const firstIndex = meta ? (meta.page - 1) * meta.limit : 0
  const from = clases.length === 0 ? 0 : firstIndex + 1
  const to = clases.length === 0 ? 0 : firstIndex + clases.length

  async function inscribirseA(clase: Clase) {
    if (alumnoId === null) return

    setEnviando(clase.id)
    setMensaje(null)
    setErrorAccion(null)

    try {
      await inscribirse(alumnoId, clase.id)
      setMensaje(`Te inscribiste a ${clase.nombre}.`)
      setVersion((actual) => actual + 1)
    } catch (error: unknown) {
      setErrorAccion(
        mensajeDeError(error, 'No se pudo completar la inscripción.'),
      )
    } finally {
      setEnviando(null)
    }
  }

  function renderAccion(clase: Clase) {
    if (inscripto.has(clase.id)) {
      return (
        <Button variant="secondary" disabled>
          Inscripto
        </Button>
      )
    }

    if (clase.cuposDisponibles <= 0) {
      return (
        <Button variant="secondary" disabled>
          Sin cupo
        </Button>
      )
    }

    return (
      <Button
        loading={enviando === clase.id}
        disabled={alumnoId === null || enviando !== null}
        onClick={() => inscribirseA(clase)}
      >
        Inscribirme
      </Button>
    )
  }

  function renderBody() {
    if (loading) {
      return (
        <tr>
          <td colSpan={COLUMNS.length} className="table__message">
            <Spinner />
          </td>
        </tr>
      )
    }

    if (clases.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMNS.length} className="table__message">
            No hay clases para mostrar.
          </td>
        </tr>
      )
    }

    return clases.map((clase) => (
      <tr
        key={clase.id}
        className={clase.cuposDisponibles <= 0 ? 'clase-llena' : undefined}
      >
        <td>{clase.nombre}</td>
        <td>{clase.tipo}</td>
        <td>{`${clase.profesor.nombre} ${clase.profesor.apellido}`}</td>
        <td>{`${clase.cuposDisponibles} de ${clase.cupoMaximo}`}</td>
        <td className="alumno-accion">{renderAccion(clase)}</td>
      </tr>
    ))
  }

  return (
    <section>
      <h1 className="page-title">Clases</h1>
      <p className="page-subtitle">
        Elegí una clase con cupo y anotate. Las clases llenas no se pueden
        elegir.
      </p>

      {errorAlumno && <Alert type="error">{errorAlumno}</Alert>}
      {mensaje && <Alert type="success">{mensaje}</Alert>}
      {errorAccion && <Alert type="error">{errorAccion}</Alert>}

      {error ? (
        <Alert type="error">{error}</Alert>
      ) : (
        <div className="data-table">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map((column, index) => (
                    <th key={index} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{renderBody()}</tbody>
            </table>
          </div>

          {!loading && (
            <div className="table-footer">
              <label className="table-footer__size">
                Registros por página
                <select
                  value={query.limit}
                  onChange={(event) =>
                    setQuery({ page: 1, limit: Number(event.target.value) })
                  }
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <span>
                Mostrando {from}–{to} de {meta?.total ?? 0}
              </span>

              <Pagination
                page={query.page}
                totalPages={totalPages}
                onPageChange={(page) =>
                  setQuery((current) => ({ ...current, page }))
                }
              />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
