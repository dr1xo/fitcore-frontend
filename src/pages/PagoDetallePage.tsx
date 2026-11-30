import { useEffect, useState } from 'react'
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
import { eliminarPago, getPago } from '../services/pagos'
import { formatMoney, formatPeriodo } from '../utils/format'
import './PagosPage.css'

type Result = { id: string; pago: Pago } | { id: string; error: string }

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

          <form className="pago-form" noValidate>
            {esAdmin && (
              <Alert type="info">
                Los pagos no se editan para conservar trazabilidad. Si se cargó
                con error, podés anularlo y registrar uno nuevo.
              </Alert>
            )}

            {errorAnulacion && <Alert type="error">{errorAnulacion}</Alert>}

            <fieldset className="pago-form__fieldset" disabled>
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
                  value={pago.fechaPago}
                  readOnly
                  disabled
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
                  value={pago.medioPago}
                  onChange={() => {}}
                  disabled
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

            {esAdmin && (
              <div className="pago-form__actions">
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
