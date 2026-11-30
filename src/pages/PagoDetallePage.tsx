import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import { useProfile } from '../hooks/useProfile'
import type { MedioPago, Pago } from '../models/pago'
import { ApiError } from '../services/api'
import {
  actualizarPago,
  eliminarPago,
  getPago,
  type ActualizarPagoDTO,
} from '../services/pagos'
import { formatMoney, formatPeriodo } from '../utils/format'
import './PagosPage.css'

type Result = { id: string; pago: Pago } | { id: string; error: string }

// De un pago solo se corrigen el medio y la fecha (PATCH /pagos/:id).
interface Correccion {
  medioPago: MedioPago
  fechaPago: string
}

const MEDIO_PAGO_OPTIONS: { value: MedioPago; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'debito', label: 'Débito' },
  { value: 'credito', label: 'Crédito' },
]

export function PagoDetallePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { profile } = useProfile()
  const esAdmin = profile === 'administracion'

  const [result, setResult] = useState<Result | null>(null)
  const [anulando, setAnulando] = useState(false)
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null)

  const [correccion, setCorreccion] = useState<Correccion | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
  const [exito, setExito] = useState(false)
  const editando = correccion !== null

  useEffect(() => {
    const controller = new AbortController()

    getPago(id, controller.signal)
      .then((pago) => {
        if (controller.signal.aborted) return
        setResult({ id, pago })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message =
          error instanceof ApiError
            ? error.message
            : 'No se pudo conectar con el servidor.'
        setResult({ id, error: message })
      })

    return () => controller.abort()
  }, [id])

  const loading = result === null || result.id !== id
  const pago = !loading && result && 'pago' in result ? result.pago : null
  const error = !loading && result && 'error' in result ? result.error : null

  function iniciarEdicion() {
    if (!pago) return
    setCorreccion({ medioPago: pago.medioPago, fechaPago: pago.fechaPago })
    setErrorGuardado(null)
    setExito(false)
  }

  function cancelarEdicion() {
    if (guardando) return
    setCorreccion(null)
    setErrorGuardado(null)
  }

  function cambiar(campo: keyof Correccion, valor: string) {
    setCorreccion((actual) => (actual ? { ...actual, [campo]: valor } : actual))
    setErrorGuardado(null)
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pago || !correccion || guardando) return

    if (!/^\d{4}-\d{2}-\d{2}$/.test(correccion.fechaPago)) {
      setErrorGuardado('Ingresá una fecha de pago válida.')
      return
    }

    // Se mandan solo los campos que cambiaron.
    const cambios: ActualizarPagoDTO = {}
    if (correccion.medioPago !== pago.medioPago) {
      cambios.medioPago = correccion.medioPago
    }
    if (correccion.fechaPago !== pago.fechaPago) {
      cambios.fechaPago = correccion.fechaPago
    }

    if (Object.keys(cambios).length === 0) {
      setErrorGuardado('No hay cambios para guardar.')
      return
    }

    setGuardando(true)
    setErrorGuardado(null)

    try {
      const actualizado = await actualizarPago(pago.id, cambios)
      setResult({ id, pago: actualizado })
      setCorreccion(null)
      setExito(true)
    } catch (err: unknown) {
      setErrorGuardado(
        err instanceof ApiError ? err.message : 'No se pudo guardar el pago.',
      )
    } finally {
      setGuardando(false)
    }
  }

  async function anular() {
    if (!pago || anulando) return

    const confirmado = window.confirm(
      `¿Querés anular el pago #${pago.id} de ${pago.cuota.alumno.apellido}, ${pago.cuota.alumno.nombre} (${formatPeriodo(pago.cuota.periodo)})? La cuota volverá a quedar impaga.`,
    )
    if (!confirmado) return

    setAnulando(true)
    setErrorAnulacion(null)

    try {
      await eliminarPago(pago.id)
      navigate('/pagos', { replace: true })
    } catch (err: unknown) {
      setErrorAnulacion(
        err instanceof ApiError ? err.message : 'No se pudo anular el pago.',
      )
      setAnulando(false)
    }
  }

  return (
    <section>
      <Link to="/pagos" className="back-link">
        ← Volver al listado
      </Link>

      {loading && <Spinner />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && pago && (
        <>
          <h1 className="page-title">Pago #{pago.id}</h1>
          <p className="page-subtitle">
            {pago.cuota.alumno.apellido}, {pago.cuota.alumno.nombre} · Período{' '}
            {formatPeriodo(pago.cuota.periodo)}
          </p>

          <form
            className="pago-form"
            noValidate
            onSubmit={guardar}
            aria-busy={guardando}
          >
            {esAdmin && (
              <Alert type="info">
                De un pago solo se pueden corregir el medio y la fecha. Si el
                monto o la cuota están mal, anulalo y registrá uno nuevo, así
                queda trazabilidad.
              </Alert>
            )}

            {exito && (
              <Alert type="success">Pago actualizado correctamente.</Alert>
            )}
            {errorGuardado && <Alert type="error">{errorGuardado}</Alert>}
            {errorAnulacion && <Alert type="error">{errorAnulacion}</Alert>}

            <fieldset
              className="pago-form__fieldset"
              disabled={!editando || guardando}
            >
              <legend>Datos del pago</legend>

              <div className="pago-form__grid">
                <FormField
                  name="id"
                  label="ID"
                  value={pago.id}
                  readOnly
                  disabled
                />

                <FormField
                  name="alumno"
                  label="Alumno"
                  value={`${pago.cuota.alumno.apellido}, ${pago.cuota.alumno.nombre}`}
                  readOnly
                  disabled
                />

                <FormField
                  name="cuotaId"
                  label="ID de cuota"
                  value={pago.cuota.id}
                  readOnly
                  disabled
                />

                <FormField
                  name="periodo"
                  label="Período"
                  value={formatPeriodo(pago.cuota.periodo)}
                  readOnly
                  disabled
                />

                <FormField
                  name="fechaPago"
                  label="Fecha de pago"
                  type="date"
                  value={correccion ? correccion.fechaPago : pago.fechaPago}
                  readOnly={!editando}
                  disabled={!editando}
                  required={editando}
                  onChange={(event) => cambiar('fechaPago', event.target.value)}
                />

                <FormField
                  name="monto"
                  label="Monto"
                  value={formatMoney(pago.monto)}
                  readOnly
                  disabled
                />

                <SelectField
                  name="medioPago"
                  label="Medio de pago"
                  options={MEDIO_PAGO_OPTIONS}
                  value={correccion ? correccion.medioPago : pago.medioPago}
                  onChange={(event) => cambiar('medioPago', event.target.value)}
                  disabled={!editando}
                  required={editando}
                />

                <FormField
                  name="registradoPor"
                  label="Registrado por"
                  value={pago.registradoPor.nombre}
                  readOnly
                  disabled
                />
              </div>
            </fieldset>

            {esAdmin && editando && (
              <div className="pago-form__actions">
                <Button key="guardar" type="submit" loading={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar'}
                </Button>

                <Button
                  key="cancelar"
                  variant="secondary"
                  disabled={guardando}
                  onClick={cancelarEdicion}
                >
                  Cancelar
                </Button>
              </div>
            )}

            {esAdmin && !editando && (
              <div className="pago-form__actions">
                <Button
                  key="editar"
                  disabled={anulando}
                  onClick={iniciarEdicion}
                >
                  Editar
                </Button>

                <Button
                  variant="secondary"
                  disabled={anulando}
                  onClick={() => navigate(`/gestion-cuotas/${pago.cuota.id}`)}
                >
                  Ver cuota asociada
                </Button>

                <Button
                  variant="danger"
                  loading={anulando}
                  disabled={anulando}
                  onClick={anular}
                >
                  {anulando ? 'Anulando...' : 'Anular pago'}
                </Button>
              </div>
            )}
          </form>
        </>
      )}
    </section>
  )
}
