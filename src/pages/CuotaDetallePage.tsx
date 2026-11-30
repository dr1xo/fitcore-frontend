import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  FormMessage,
  Spinner,
} from '../components/ui'
import { useForm } from '../hooks/useForm'
import { ApiError } from '../services/api'
import { getCuota, updateCuota } from '../services/cuotas'
import { CUOTA_ESTADO_LABEL, type Cuota } from '../types/cuota'
import { formatDate, formatPeriodo } from '../utils/format'
import { pattern, positiveNumber, required } from '../utils/validators'
import './AlumnosPage.css'
import './CuotasPage.css'

type Result = { id: string; cuota: Cuota } | { id: string; error: string }

type CuotaFormValues = {
  monto: string
  fechaVencimiento: string
}

const MEDIO_PAGO_LABEL: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  debito: 'Débito',
  credito: 'Crédito',
}

function toFormValues(cuota: Cuota): CuotaFormValues {
  return {
    monto: String(cuota.monto),
    fechaVencimiento: cuota.fechaVencimiento,
  }
}

interface CuotaFormProps {
  cuota: Cuota
  onSaved: (cuota: Cuota) => void
}

// Formulario con todos los datos de la cuota. Arranca en modo ver (campos
// deshabilitados); "Editar" habilita monto y vencimiento y "Guardar" llama al PUT.
function CuotaForm({ cuota, onSaved }: CuotaFormProps) {
  const [editando, setEditando] = useState(false)
  const estaPagada = cuota.pago !== null

  const form = useForm<CuotaFormValues>({
    initialValues: toFormValues(cuota),
    rules: {
      monto: [
        required(),
        positiveNumber('Ingresá un monto mayor a 0'),
        pattern(
          /^\d+(?:[.,]\d{1,2})?$/,
          'El monto puede tener hasta dos decimales',
        ),
      ],
      fechaVencimiento: [
        required(),
        pattern(/^\d{4}-\d{2}-\d{2}$/, 'Ingresá una fecha válida'),
      ],
    },
    onSubmit: async (values) => {
      try {
        const monto = Number(values.monto.trim().replace(',', '.'))
        const actualizada = await updateCuota(String(cuota.id), {
          monto,
          fechaVencimiento: values.fechaVencimiento.trim(),
        })
        onSaved(actualizada)
        setEditando(false)
      } catch (error) {
        throw new Error(
          error instanceof ApiError
            ? error.message
            : 'No se pudo guardar la cuota.',
        )
      }
    },
    successMessage: 'Los datos de la cuota se guardaron correctamente',
  })

  function iniciarEdicion() {
    form.reset(toFormValues(cuota))
    setEditando(true)
  }

  function cancelarEdicion() {
    form.reset(toFormValues(cuota))
    setEditando(false)
  }

  return (
    <form className="cuota-form" onSubmit={form.handleSubmit} noValidate>
      {estaPagada && (
        <Alert type="info">
          Esta cuota ya está pagada y no puede modificarse.
        </Alert>
      )}

      <fieldset
        className="cuota-form__fieldset"
        disabled={!editando || form.submitting}
      >
        <legend>Datos de la cuota</legend>

        <div className="cuota-form__grid">
          <FormField
            label="Monto"
            type="number"
            step="0.01"
            min="0.01"
            required
            {...form.getFieldProps('monto')}
          />

          <FormField
            label="Fecha de vencimiento"
            type="date"
            required
            {...form.getFieldProps('fechaVencimiento')}
          />

          {/* Datos que administra el servidor o son inmutables en PUT. */}
          <FormField name="id" label="ID" value={cuota.id} disabled />

          <FormField
            name="alumno"
            label="Alumno"
            value={`${cuota.alumno.apellido}, ${cuota.alumno.nombre}`}
            disabled
          />

          <FormField
            name="periodo"
            label="Período"
            value={formatPeriodo(cuota.periodo)}
            disabled
          />

          <FormField
            name="estado"
            label="Estado"
            value={CUOTA_ESTADO_LABEL[cuota.estado]}
            disabled
          />

          <FormField
            name="fechaPago"
            label="Fecha de pago"
            value={cuota.pago ? formatDate(cuota.pago.fechaPago) : '—'}
            disabled
          />

          <FormField
            name="medioPago"
            label="Medio de pago"
            value={
              cuota.pago
                ? (MEDIO_PAGO_LABEL[cuota.pago.medioPago] ??
                  cuota.pago.medioPago)
                : '—'
            }
            disabled
          />
        </div>
      </fieldset>

      <FormMessage status={form.status} message={form.message} />

      <div className="cuota-form__actions">
        {editando ? (
          <>
            <Button key="guardar" type="submit" loading={form.submitting}>
              {form.submitting ? 'Guardando...' : 'Guardar'}
            </Button>
            <Button
              key="cancelar"
              type="button"
              variant="secondary"
              disabled={form.submitting}
              onClick={cancelarEdicion}
            >
              Cancelar
            </Button>
          </>
        ) : (
          <Button
            key="editar"
            type="button"
            disabled={estaPagada}
            onClick={(event) => {
              event.preventDefault()
              iniciarEdicion()
            }}
          >
            Editar
          </Button>
        )}
      </div>
    </form>
  )
}

export function CuotaDetallePage() {
  const { id = '' } = useParams()
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getCuota(id, controller.signal)
      .then((cuota) => setResult({ id, cuota }))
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
  const cuota = result && 'cuota' in result ? result.cuota : null
  const error = result && 'error' in result ? result.error : null

  return (
    <section>
      <Link to="/gestion-cuotas" className="back-link">
        ← Volver al listado
      </Link>

      {loading && <Spinner />}
      {!loading && error && <Alert type="error">{error}</Alert>}

      {!loading && cuota && (
        <>
          <h1 className="page-title">Cuota {formatPeriodo(cuota.periodo)}</h1>
          <p className="page-subtitle">
            <span className={`badge badge--${cuota.estado}`}>
              {CUOTA_ESTADO_LABEL[cuota.estado]}
            </span>
          </p>

          <CuotaForm
            key={cuota.id}
            cuota={cuota}
            onSaved={(actualizada) => setResult({ id, cuota: actualizada })}
          />
        </>
      )}
    </section>
  )
}
