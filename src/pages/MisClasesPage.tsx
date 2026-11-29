import { useEffect, useState } from 'react'
import { Alert, Pagination, Spinner } from '../components/ui'
import { useSession } from '../hooks/useSession'
import { ApiError } from '../services/api'
import { getClases } from '../services/clases'
import {
  getDetalleMiClase,
  type DetalleMiClase,
} from '../services/mis-clases'
import type { Clase } from '../models/clase'
import type { DiaSemana } from '../models/horario'
import type { PaginatedResponse } from '../types/api'
import './ClasesPage.css'
import './MisClasesPage.css'

const DIAS: DiaSemana[] = [
  'lunes',
  'martes',
  'miercoles',
  'jueves',
  'viernes',
  'sabado',
  'domingo',
]

const DIA_LABEL: Record<DiaSemana, string> = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sabado: 'Sábado',
  domingo: 'Domingo',
}

function mensajeError(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo conectar con el servidor.'
}

export function MisClasesPage() {
  const { usuario, token } = useSession()

  if (!usuario || !token || usuario.perfil !== 'Profesor') {
    return <Alert type="error">Necesitás una sesión de Profesor.</Alert>
  }

  return <ListadoMisClases key={`${usuario.id}:${token}`} />
}

function ListadoMisClases() {
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [seleccionada, setSeleccionada] = useState<number | null>(null)

  const [resultado, setResultado] = useState<{
    key: string
    response?: PaginatedResponse<Clase>
    error?: string
  } | null>(null)

  const key = `${page}:${retry}`

  useEffect(() => {
    const controller = new AbortController()

    getClases(
      {
        page,
        limit: 10,
        sortBy: 'nombre',
        order: 'asc',
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return

        const ultimaPagina = Math.max(1, response.meta.totalPages)

        if (page > ultimaPagina) {
          setPage(ultimaPagina)
          return
        }

        setResultado({ key, response })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setResultado({ key, error: mensajeError(error) })
      })

    return () => controller.abort()
  }, [page, key])

  const actual = resultado?.key === key ? resultado : null
  const response = actual?.response

  return (
    <section className="clases-page">
      <h1 className="page-title">Mis clases</h1>

      <p className="page-subtitle">
        Consultá tus clases asignadas, sus horarios y alumnos inscriptos.
      </p>

      {!actual ? (
        <Spinner />
      ) : actual.error ? (
        <div role="alert">
          <Alert type="error">{actual.error}</Alert>

          <button
            className="clases-action"
            type="button"
            onClick={() => setRetry((valor) => valor + 1)}
          >
            Reintentar
          </button>
        </div>
      ) : response && response.data.length === 0 ? (
        <p role="status">Todavía no tenés clases asignadas.</p>
      ) : response ? (
        <>
          {response.data.map((clase) => {
            const abierta = seleccionada === clase.id

            return (
              <article className="clases-card" key={clase.id}>
                <div className="mis-clases-heading">
                  <div>
                    <h2>{clase.nombre}</h2>
                    <p>{clase.tipo}</p>
                  </div>

                  <span
                    className={`clases-cupo ${
                      clase.cuposDisponibles > 0
                        ? 'clases-cupo--disponible'
                        : 'clases-cupo--completo'
                    }`}
                  >
                    {clase.cuposDisponibles > 0
                      ? `${clase.cuposDisponibles} cupos disponibles`
                      : 'Sin cupo'}
                  </span>
                </div>

                <p>
                  Ocupados: {clase.cuposOcupados} de {clase.cupoMaximo}.
                </p>

                <button
                  className="clases-action"
                  type="button"
                  aria-expanded={abierta}
                  aria-controls={`detalle-mi-clase-${clase.id}`}
                  onClick={() =>
                    setSeleccionada(abierta ? null : clase.id)
                  }
                >
                  {abierta
                    ? 'Ocultar horarios y alumnos'
                    : 'Ver horarios y alumnos'}
                </button>

                <div id={`detalle-mi-clase-${clase.id}`} hidden={!abierta}>
                  {abierta && <DetalleClaseProfesor id={clase.id} />}
                </div>
              </article>
            )
          })}

          <Pagination
            page={response.meta.page}
            totalPages={Math.max(1, response.meta.totalPages)}
            onPageChange={(nuevaPagina) => {
              setSeleccionada(null)
              setPage(nuevaPagina)
            }}
          />
        </>
      ) : null}
    </section>
  )
}

function DetalleClaseProfesor({ id }: { id: number }) {
  const [datos, setDatos] = useState<DetalleMiClase | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getDetalleMiClase(id, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return

        setDatos(response)
        setError(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setError(mensajeError(error))
      })

    return () => controller.abort()
  }, [id, retry])

  if (error) {
    return (
      <div className="mis-clases-detail" role="alert">
        <Alert type="error">{error}</Alert>

        <button
          className="clases-action"
          type="button"
          onClick={() => {
            setDatos(null)
            setError(null)
            setRetry((valor) => valor + 1)
          }}
        >
          Reintentar
        </button>
      </div>
    )
  }

  if (!datos) return <Spinner />

  const horarios = [...datos.clase.horarios].sort(
    (a, b) =>
      DIAS.indexOf(a.diaSemana) - DIAS.indexOf(b.diaSemana) ||
      a.horaInicio.localeCompare(b.horaInicio),
  )

  return (
    <div className="mis-clases-detail">
      <h3>Horarios</h3>

      {horarios.length === 0 ? (
        <p>Esta clase todavía no tiene horarios asignados.</p>
      ) : (
        <div className="data-table">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th scope="col">Día</th>
                  <th scope="col">Inicio</th>
                  <th scope="col">Fin</th>
                </tr>
              </thead>

              <tbody>
                {horarios.map((horario) => (
                  <tr key={horario.id}>
                    <td>{DIA_LABEL[horario.diaSemana]}</td>
                    <td>{horario.horaInicio.slice(0, 5)}</td>
                    <td>{horario.horaFin.slice(0, 5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h3>Alumnos inscriptos ({datos.inscripciones.length})</h3>

      {datos.inscripciones.length === 0 ? (
        <p>No hay alumnos con inscripción activa.</p>
      ) : (
        <div className="data-table">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th scope="col">Apellido</th>
                  <th scope="col">Nombre</th>
                  <th scope="col">Fecha de inscripción</th>
                </tr>
              </thead>

              <tbody>
                {datos.inscripciones.map((inscripcion) => (
                  <tr key={inscripcion.id}>
                    <td>{inscripcion.alumno.apellido}</td>
                    <td>{inscripcion.alumno.nombre}</td>
                    <td>
                      {inscripcion.fechaInscripcion
                        .split('-')
                        .reverse()
                        .join('/')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}