import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExportarInscripcionesButton } from '../components/ExportarInscripcionesButton'
import {
  Alert,
  Button,
  FormField,
  Pagination,
  SelectField,
  Spinner,
  type SelectOption,
} from '../components/ui'
import type { Inscripcion } from '../models/inscripcion'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getClases } from '../services/clases'
import {
  getInscripciones,
  type InscripcionesQuery,
} from '../services/inscripciones'
import type { PaginatedResponse } from '../types/api'
import { formatDate } from '../utils/format'
import './InscripcionesPage.css'

const PAGE_SIZES = [5, 10, 20, 50]

const COLUMNS = [
  'Alumno',
  'Clase',
  'Fecha de inscripción',
  'Estado',
]

const FILTROS_VACIOS = {
  alumnoId: '',
  claseId: '',
  fecha: '',
}

type Result =
  | { key: string; response: PaginatedResponse<Inscripcion> }
  | { key: string; error: string }

function queryKey(query: InscripcionesQuery): string {
  return JSON.stringify(query)
}

function mensajeDeError(error: unknown, otroError: string): string {
  return error instanceof ApiError ? error.message : otroError
}

export function InscripcionesPage() {
  const navigate = useNavigate()

  const [query, setQuery] = useState<InscripcionesQuery>({
    page: 1,
    limit: PAGE_SIZES[1],
    ...FILTROS_VACIOS,
  })

  const [result, setResult] = useState<Result | null>(null)

  const [alumnos, setAlumnos] = useState<SelectOption[]>([])
  const [clases, setClases] = useState<SelectOption[]>([])
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null)

  // Opciones de los filtros: alumnos y clases.
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getAlumnos(
        { page: 1, limit: 100, search: '', estado: '' },
        controller.signal,
      ),
      getClases(
        { page: 1, limit: 100, sortBy: 'nombre' },
        controller.signal,
      ),
    ])
      .then(([respuestaAlumnos, respuestaClases]) => {
        if (controller.signal.aborted) return

        setAlumnos(
          respuestaAlumnos.data
            .map((alumno) => ({
              value: String(alumno.id),
              label: `${alumno.apellido}, ${alumno.nombre}`,
            }))
            .sort((a, b) => a.label.localeCompare(b.label, 'es')),
        )

        setClases(
          respuestaClases.data.map((clase) => ({
            value: String(clase.id),
            label: clase.nombre,
          })),
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setErrorOpciones(
          mensajeDeError(
            error,
            'No se pudieron cargar los alumnos y las clases para filtrar.',
          ),
        )
      })

    return () => controller.abort()
  }, [])

  // Se actualiza al cambiar la página, el tamaño o los filtros.
  useEffect(() => {
    const controller = new AbortController()
    const key = queryKey(query)

    getInscripciones(query, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        setResult({ key, response })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setResult({
          key,
          error: mensajeDeError(
            error,
            'No se pudo conectar con el servidor.',
          ),
        })
      })

    return () => controller.abort()
  }, [query])

  const loading = result === null || result.key !== queryKey(query)

  const response =
    !loading && result && 'response' in result
      ? result.response
      : null

  const error =
    !loading && result && 'error' in result ? result.error : null

  const inscripciones = response?.data ?? []
  const meta = response?.meta

  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const firstIndex = meta ? (meta.page - 1) * meta.limit : 0
  const from = inscripciones.length === 0 ? 0 : firstIndex + 1
  const to =
    inscripciones.length === 0
      ? 0
      : firstIndex + inscripciones.length

  const hayFiltros = Boolean(
    query.alumnoId || query.claseId || query.fecha,
  )

  function cambiarFiltro(
    campo: keyof typeof FILTROS_VACIOS,
    valor: string,
  ) {
    setQuery((current) => ({
      ...current,
      [campo]: valor,
      page: 1,
    }))
  }

  function abrirDetalle(id: number) {
    navigate(`/inscripciones/${id}`)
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

    if (inscripciones.length === 0) {
      return (
        <tr>
          <td colSpan={COLUMNS.length} className="table__message">
            No se encontraron inscripciones.
          </td>
        </tr>
      )
    }

    return inscripciones.map((inscripcion) => (
      <tr
        key={inscripcion.id}
        className="inscripciones-row"
        tabIndex={0}
        onClick={() => abrirDetalle(inscripcion.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            abrirDetalle(inscripcion.id)
          }
        }}
      >
        <td>
          {`${inscripcion.alumno.apellido}, ${inscripcion.alumno.nombre}`}
        </td>

        <td>{inscripcion.clase.nombre}</td>

        <td>{formatDate(inscripcion.fechaInscripcion)}</td>

        <td>
          <span
            className={`inscripcion-estado inscripcion-estado--${inscripcion.estado}`}
          >
            {inscripcion.estado === 'activa'
              ? 'Activa'
              : 'Cancelada'}
          </span>
        </td>
      </tr>
    ))
  }

  return (
    <section>
      <h1 className="page-title">Inscripciones</h1>

      <p className="page-subtitle">
        Buscá por alumno, clase o fecha y hacé click en una inscripción
        para ver su detalle.
      </p>

      <div className="inscripciones-actions">
        <Button onClick={() => navigate('/inscripciones/nueva')}>
          Nueva inscripción
        </Button>
        <ExportarInscripcionesButton
          query={query}
          disabled={loading || Boolean(error)}
        />
      </div>

      <div className="inscripciones-toolbar">
        <SelectField
          name="alumnoId"
          label="Alumno"
          options={alumnos}
          placeholder="Todos los alumnos"
          value={query.alumnoId}
          onChange={(event) =>
            cambiarFiltro('alumnoId', event.target.value)
          }
        />

        <SelectField
          name="claseId"
          label="Clase"
          options={clases}
          placeholder="Todas las clases"
          value={query.claseId}
          onChange={(event) =>
            cambiarFiltro('claseId', event.target.value)
          }
        />

        <FormField
          name="fecha"
          label="Fecha de inscripción"
          type="date"
          value={query.fecha}
          onChange={(event) =>
            cambiarFiltro('fecha', event.target.value)
          }
        />

        <Button
          variant="secondary"
          disabled={!hayFiltros}
          onClick={() =>
            setQuery((current) => ({
              ...current,
              ...FILTROS_VACIOS,
              page: 1,
            }))
          }
        >
          Limpiar filtros
        </Button>
      </div>

      {errorOpciones && (
        <Alert type="error">{errorOpciones}</Alert>
      )}

      {error ? (
        <Alert type="error">{error}</Alert>
      ) : (
        <div className="data-table" aria-busy={loading}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column} scope="col">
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
                    setQuery((current) => ({
                      ...current,
                      limit: Number(event.target.value),
                      page: 1,
                    }))
                  }
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <span aria-live="polite">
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