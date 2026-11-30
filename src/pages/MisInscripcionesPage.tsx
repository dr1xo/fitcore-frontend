import { useEffect, useState } from 'react'
import { Alert, Button, Pagination, Spinner } from '../components/ui'
import type { Inscripcion } from '../models/inscripcion'
import { ApiError } from '../services/api'
import {
  cancelarInscripcion,
  getInscripciones,
} from '../services/inscripciones'
import type { PaginatedResponse } from '../types/api'
import { formatDate } from '../utils/format'
import './AlumnoClasesPage.css'

const PAGE_SIZES = [5, 10, 20, 50]

const COLUMNS = ['Clase', 'Fecha de inscripción', 'Estado', '']

type Query = { page: number; limit: number }

type Result =
  | { key: string; response: PaginatedResponse<Inscripcion> }
  | { key: string; error: string }

function mensajeDeError(error: unknown, otroError: string): string {
  return error instanceof ApiError ? error.message : otroError
}

// Perfil Alumno: sus inscripciones (el back devuelve solo las suyas), con opción de cancelar.
export function MisInscripcionesPage() {
  const [query, setQuery] = useState<Query>({ page: 1, limit: PAGE_SIZES[1] })
  const [result, setResult] = useState<Result | null>(null)
  // Se incrementa para volver a pedir los datos después de cancelar.
  const [version, setVersion] = useState(0)

  const [cancelando, setCancelando] = useState<number | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const key = JSON.stringify({ query, version })

    getInscripciones(
      { ...query, alumnoId: '', claseId: '', fecha: '' },
      controller.signal,
    )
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

  const inscripciones = response?.data ?? []
  const meta = response?.meta
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const firstIndex = meta ? (meta.page - 1) * meta.limit : 0
  const from = inscripciones.length === 0 ? 0 : firstIndex + 1
  const to = inscripciones.length === 0 ? 0 : firstIndex + inscripciones.length

  async function cancelar(inscripcion: Inscripcion) {
    const confirmado = window.confirm(
      `¿Querés cancelar tu inscripción a ${inscripcion.clase.nombre}?`,
    )
    if (!confirmado) return

    setCancelando(inscripcion.id)
    setMensaje(null)
    setErrorAccion(null)

    try {
      await cancelarInscripcion(inscripcion.id)
      setMensaje(`Cancelaste tu inscripción a ${inscripcion.clase.nombre}.`)
      setVersion((actual) => actual + 1)
    } catch (error: unknown) {
      setErrorAccion(
        mensajeDeError(error, 'No se pudo cancelar la inscripción.'),
      )
    } finally {
      setCancelando(null)
    }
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
            Todavía no te inscribiste a ninguna clase.
          </td>
        </tr>
      )
    }

    return inscripciones.map((inscripcion) => (
      <tr key={inscripcion.id}>
        <td>{inscripcion.clase.nombre}</td>
        <td>{formatDate(inscripcion.fechaInscripcion)}</td>
        <td>
          <span
            className={`inscripcion-estado inscripcion-estado--${inscripcion.estado}`}
          >
            {inscripcion.estado === 'activa' ? 'Activa' : 'Cancelada'}
          </span>
        </td>
        <td className="alumno-accion">
          {inscripcion.estado === 'activa' && (
            <Button
              variant="danger"
              loading={cancelando === inscripcion.id}
              disabled={cancelando !== null}
              onClick={() => cancelar(inscripcion)}
            >
              Cancelar
            </Button>
          )}
        </td>
      </tr>
    ))
  }

  return (
    <section>
      <h1 className="page-title">Mis reservas</h1>
      <p className="page-subtitle">
        Las clases a las que estás inscripto. Podés cancelar las que siguen
        activas.
      </p>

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
