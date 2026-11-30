import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  Pagination,
  SelectField,
  Spinner,
  type SelectOption,
} from '../components/ui'
import { useProfile } from '../hooks/useProfile'
import type { MedioPago, Pago } from '../models/pago'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getPagos, type PagosOrder, type PagosQuery } from '../services/pagos'
import type { PaginatedResponse } from '../types/api'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import { ExportarPagosButton } from '../components/ExportarPagosButton'
import './PagosPage.css'

const PAGE_SIZES = [5, 10, 20, 50]

const ADMIN_COLUMNS = [
  'Alumno',
  'Período',
  'Fecha de pago',
  'Monto',
  'Medio de pago',
  'Registrado por',
]

const ALUMNO_COLUMNS = ['Período', 'Fecha de pago', 'Monto', 'Medio de pago']

const MEDIO_PAGO_OPTIONS: { value: MedioPago; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'debito', label: 'Débito' },
  { value: 'credito', label: 'Crédito' },
]

const ORDEN_OPTIONS: { value: PagosOrder; label: string }[] = [
  { value: 'desc', label: 'Más recientes primero' },
  { value: 'asc', label: 'Más antiguos primero' },
]

const MEDIO_PAGO_LABEL: Record<MedioPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  debito: 'Débito',
  credito: 'Crédito',
}

const FILTROS_VACIOS = {
  alumnoId: '',
  fecha: '',
  medioPago: '' as '' | MedioPago,
}

type Result =
  | { key: string; response: PaginatedResponse<Pago> }
  | { key: string; error: string }

function queryKey(query: PagosQuery, esAdmin: boolean): string {
  return JSON.stringify(esAdmin ? query : { ...query, alumnoId: '' })
}

function mensajeDeError(error: unknown, otroError: string): string {
  return error instanceof ApiError ? error.message : otroError
}

export function PagosPage() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const esAdmin = profile === 'administracion'
  const columns = esAdmin ? ADMIN_COLUMNS : ALUMNO_COLUMNS

  const [query, setQuery] = useState<PagosQuery>({
    page: 1,
    limit: PAGE_SIZES[1],
    order: 'desc',
    ...FILTROS_VACIOS,
  })
  const [result, setResult] = useState<Result | null>(null)
  const [alumnos, setAlumnos] = useState<SelectOption[]>([])
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null)

  // Solo Administración filtra por alumno; el Alumno ve únicamente sus propios pagos.
  useEffect(() => {
    if (!esAdmin) return

    const controller = new AbortController()

    getAlumnos(
      { page: 1, limit: 100, search: '', estado: '' },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return

        setAlumnos(
          response.data
            .map((alumno) => ({
              value: String(alumno.id),
              label: `${alumno.apellido}, ${alumno.nombre}`,
            }))
            .sort((a, b) => a.label.localeCompare(b.label, 'es')),
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setErrorOpciones(
          mensajeDeError(
            error,
            'No se pudieron cargar los alumnos para filtrar.',
          ),
        )
      })

    return () => controller.abort()
  }, [esAdmin])

  // Consulta el listado al cambiar página, orden o filtros.
  useEffect(() => {
    const controller = new AbortController()
    const consultaEfectiva: PagosQuery = esAdmin
      ? query
      : { ...query, alumnoId: '' }
    const key = queryKey(query, esAdmin)

    getPagos(consultaEfectiva, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return
        setResult({ key, response })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setResult({
          key,
          error: mensajeDeError(error, 'No se pudo conectar con el servidor.'),
        })
      })

    return () => controller.abort()
  }, [query, esAdmin])

  const loading = result === null || result.key !== queryKey(query, esAdmin)
  const response =
    !loading && result && 'response' in result ? result.response : null
  const error = !loading && result && 'error' in result ? result.error : null

  const pagos = response?.data ?? []
  const meta = response?.meta
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const firstIndex = meta ? (meta.page - 1) * meta.limit : 0
  const from = pagos.length === 0 ? 0 : firstIndex + 1
  const to = pagos.length === 0 ? 0 : firstIndex + pagos.length

  const hayFiltros = Boolean(
    (esAdmin && query.alumnoId) || query.fecha || query.medioPago,
  )

  function abrirDetalle(id: number) {
    navigate(`/pagos/${id}`)
  }

  function renderBody() {
    if (loading) {
      return (
        <tr>
          <td colSpan={columns.length} className="table__message">
            <Spinner />
          </td>
        </tr>
      )
    }

    if (pagos.length === 0) {
      return (
        <tr>
          <td colSpan={columns.length} className="table__message">
            {!esAdmin && !hayFiltros
              ? 'Todavía no tenés pagos registrados.'
              : 'No se encontraron pagos.'}
          </td>
        </tr>
      )
    }

    return pagos.map((pago) => (
      <tr
        key={pago.id}
        className="pagos-row"
        tabIndex={0}
        onClick={() => abrirDetalle(pago.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            abrirDetalle(pago.id)
          }
        }}
      >
        {esAdmin && (
          <td>
            {`${pago.cuota.alumno.apellido}, ${pago.cuota.alumno.nombre}`}
          </td>
        )}
        <td>{formatPeriodo(pago.cuota.periodo)}</td>
        <td>{formatDate(pago.fechaPago)}</td>
        <td>{formatMoney(pago.monto)}</td>
        <td>
          <span className="pago-medio">{MEDIO_PAGO_LABEL[pago.medioPago]}</span>
        </td>
        {esAdmin && <td>{pago.registradoPor.nombre}</td>}
      </tr>
    ))
  }

  return (
    <section>
      <h1 className="page-title">{esAdmin ? 'Pagos' : 'Mis pagos'}</h1>
      <p className="page-subtitle">
        {esAdmin
          ? 'Buscá por alumno, fecha o medio de pago y hacé click en un pago para ver su detalle.'
          : 'Consultá tu historial de pagos ordenado por fecha y hacé click en un registro para ver su detalle.'}
      </p>

      <div className="pagos-actions">
        {esAdmin && (
          <Button onClick={() => navigate('/pagos/nuevo')}>
            Registrar pago
          </Button>
        )}

        <ExportarPagosButton
          query={query}
          esAdmin={esAdmin}
          disabled={loading || Boolean(error)}
        />
      </div>

      <div className="pagos-toolbar">
        {esAdmin && (
          <SelectField
            name="alumnoId"
            label="Alumno"
            options={alumnos}
            placeholder="Todos los alumnos"
            value={query.alumnoId}
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                alumnoId: event.target.value,
                page: 1,
              }))
            }
          />
        )}

        <FormField
          name="fecha"
          label="Fecha de pago"
          type="date"
          value={query.fecha}
          onChange={(event) =>
            setQuery((current) => ({
              ...current,
              fecha: event.target.value,
              page: 1,
            }))
          }
        />

        <SelectField
          name="medioPago"
          label="Medio de pago"
          options={MEDIO_PAGO_OPTIONS}
          placeholder="Todos los medios"
          value={query.medioPago}
          onChange={(event) =>
            setQuery((current) => ({
              ...current,
              medioPago: event.target.value as '' | MedioPago,
              page: 1,
            }))
          }
        />

        <SelectField
          name="order"
          label="Orden por fecha"
          options={ORDEN_OPTIONS}
          value={query.order ?? 'desc'}
          onChange={(event) =>
            setQuery((current) => ({
              ...current,
              order: event.target.value as PagosOrder,
              page: 1,
            }))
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

      {esAdmin && errorOpciones && <Alert type="error">{errorOpciones}</Alert>}

      {error ? (
        <Alert type="error">{error}</Alert>
      ) : (
        <div className="data-table" aria-busy={loading}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  {columns.map((column) => (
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
