import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import type { MedioPago, Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { getCuotas } from '../services/cuotas'
import { crearPago, type CrearPagoDTO } from '../services/pagos'
import {
  CUOTA_ESTADO_LABEL,
  type Cuota,
  type CuotaEstado,
} from '../types/cuota'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import './PagosPage.css'

type Valores = {
  cuotaId: string
  monto: string
  medioPago: string
  fechaPago: string
}

type Errores = Partial<Record<keyof Valores, string>>

const VALORES_INICIALES: Valores = {
  cuotaId: '',
  monto: '',
  medioPago: '',
  fechaPago: '',
}

const MEDIO_PAGO_OPTIONS: { value: MedioPago; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'debito', label: 'Débito' },
  { value: 'credito', label: 'Crédito' },
]

const MEDIOS_VALIDOS = new Set<string>(MEDIO_PAGO_OPTIONS.map((o) => o.value))

function mensajeError(error: unknown, respaldo: string): string {
  return error instanceof ApiError ? error.message : respaldo
}

async function cargarCuotasPorEstado(
  estado: CuotaEstado,
  signal: AbortSignal,
): Promise<Cuota[]> {
  const lista: Cuota[] = []
  let page = 1

  while (true) {
    const respuesta = await getCuotas(
      { page, limit: 100, alumnoId: '', periodo: '', estado },
      signal,
    )

    if (signal.aborted) return []

    lista.push(...respuesta.data)

    if (page >= respuesta.meta.totalPages) break
    page++
  }

  return lista
}

function validar(valores: Valores, cuotaSeleccionada?: Cuota): Errores {
  const errores: Errores = {}

  if (!valores.cuotaId) {
    errores.cuotaId = 'Seleccioná una cuota impaga'
  } else if (!cuotaSeleccionada) {
    errores.cuotaId = 'La cuota seleccionada no es válida'
  }

  const montoTexto = valores.monto.trim().replace(',', '.')
  if (!montoTexto) {
    errores.monto = 'Ingresá el monto del pago'
  } else {
    const montoNumero = Number(montoTexto)
    if (!Number.isFinite(montoNumero) || montoNumero <= 0) {
      errores.monto = 'Ingresá un monto mayor a 0'
    } else if (!/^\d+(?:\.\d{1,2})?$/.test(montoTexto)) {
      errores.monto = 'El monto puede tener hasta dos decimales'
    } else if (cuotaSeleccionada && montoNumero !== cuotaSeleccionada.monto) {
      errores.monto = `El monto debe coincidir con el de la cuota (${formatMoney(cuotaSeleccionada.monto)})`
    }
  }

  if (!valores.medioPago) {
    errores.medioPago = 'Seleccioná un medio de pago'
  } else if (!MEDIOS_VALIDOS.has(valores.medioPago)) {
    errores.medioPago = 'Seleccioná un medio de pago válido'
  }

  const fecha = valores.fechaPago.trim()
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    errores.fechaPago = 'Ingresá una fecha válida (AAAA-MM-DD)'
  }

  return errores
}

export function PagoNuevoPage() {
  const navigate = useNavigate()

  const [cuotas, setCuotas] = useState<Cuota[]>([])
  const [cargandoCuotas, setCargandoCuotas] = useState(true)
  const [errorCuotas, setErrorCuotas] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)

  const [valores, setValores] = useState<Valores>(VALORES_INICIALES)
  const [errores, setErrores] = useState<Errores>({})
  const [guardando, setGuardando] = useState(false)
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
  const [creado, setCreado] = useState<Pago | null>(null)

  const envioRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      cargarCuotasPorEstado('vencida', controller.signal),
      cargarCuotasPorEstado('pendiente', controller.signal),
    ])
      .then(([vencidas, pendientes]) => {
        if (controller.signal.aborted) return

        const impagas = [...vencidas, ...pendientes].sort(
          (a, b) =>
            a.alumno.apellido.localeCompare(b.alumno.apellido, 'es') ||
            a.alumno.nombre.localeCompare(b.alumno.nombre, 'es') ||
            a.periodo.localeCompare(b.periodo),
        )

        setCuotas(impagas)
        setErrorCuotas(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setErrorCuotas(
          mensajeError(
            error,
            'No se pudieron cargar las cuotas impagas. Intentá nuevamente.',
          ),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoCuotas(false)
        }
      })

    return () => controller.abort()
  }, [recarga])

  useEffect(() => {
    return () => envioRef.current?.abort()
  }, [])

  const cuotaSeleccionada = cuotas.find(
    (item) => String(item.id) === valores.cuotaId,
  )

  const opcionesCuotas = cuotas.map((cuota) => ({
    value: String(cuota.id),
    label: `${cuota.alumno.apellido}, ${cuota.alumno.nombre} · ${formatPeriodo(cuota.periodo)} · ${formatMoney(cuota.monto)} (${CUOTA_ESTADO_LABEL[cuota.estado]})`,
  }))

  function seleccionarCuota(cuotaId: string) {
    const elegida = cuotas.find((item) => String(item.id) === cuotaId)

    setValores((actuales) => ({
      ...actuales,
      cuotaId,
      monto: elegida ? String(elegida.monto) : '',
    }))
    setErrores((actuales) => ({
      ...actuales,
      cuotaId: undefined,
      monto: undefined,
    }))
    setErrorGuardado(null)
  }

  function cambiarCampo(
    campo: Exclude<keyof Valores, 'cuotaId'>,
    valor: string,
  ) {
    setValores((actuales) => ({ ...actuales, [campo]: valor }))
    setErrores((actuales) => ({ ...actuales, [campo]: undefined }))
    setErrorGuardado(null)
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (guardando) return

    const encontrados = validar(valores, cuotaSeleccionada)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0 || !cuotaSeleccionada) return

    const payload: CrearPagoDTO = {
      cuotaId: cuotaSeleccionada.id,
      monto: Number(valores.monto.trim().replace(',', '.')),
      medioPago: valores.medioPago as MedioPago,
    }

    const fecha = valores.fechaPago.trim()
    if (fecha) {
      payload.fechaPago = fecha
    }

    const controller = new AbortController()
    envioRef.current = controller
    setGuardando(true)
    setErrorGuardado(null)

    try {
      const resultado = await crearPago(payload, controller.signal)
      if (controller.signal.aborted) return

      setCreado(resultado)
    } catch (error: unknown) {
      if (controller.signal.aborted) return

      setErrorGuardado(
        mensajeError(
          error,
          'No se pudo registrar el pago. Intentá nuevamente.',
        ),
      )
    } finally {
      if (!controller.signal.aborted) {
        setGuardando(false)
      }
    }
  }

  function registrarOtro() {
    setCreado(null)
    setValores(VALORES_INICIALES)
    setErrores({})
    setErrorGuardado(null)
    setCargandoCuotas(true)
    setRecarga((actual) => actual + 1)
  }

  if (creado) {
    return (
      <section>
        <Link to="/pagos" className="back-link">
          ← Volver al listado
        </Link>

        <h1 className="page-title">Pago registrado</h1>

        <div className="pago-form">
          <Alert type="success">
            El pago #{creado.id} se registró correctamente. La cuota de{' '}
            {creado.cuota.alumno.apellido}, {creado.cuota.alumno.nombre} (
            {formatPeriodo(creado.cuota.periodo)}) pasó a estado Pagada.
          </Alert>

          <p className="pago-nuevo__resumen">
            Fecha de pago: <strong>{formatDate(creado.fechaPago)}</strong> ·
            Monto: <strong>{formatMoney(creado.monto)}</strong>
          </p>

          <div className="pago-form__actions">
            <Button onClick={() => navigate(`/pagos/${creado.id}`)}>
              Ver detalle del pago
            </Button>
            <Button variant="secondary" onClick={registrarOtro}>
              Registrar otro pago
            </Button>
            <Button variant="secondary" onClick={() => navigate('/pagos')}>
              Volver al listado
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section>
      <Link to="/pagos" className="back-link">
        ← Volver al listado
      </Link>

      <h1 className="page-title">Registrar pago</h1>
      <p className="page-subtitle">
        Elegí una cuota impaga, verificá el monto y seleccioná el medio de pago.
      </p>

      {cargandoCuotas && <Spinner label="Cargando cuotas impagas..." />}

      {errorCuotas && (
        <div className="pago-nuevo__error">
          <Alert type="error">{errorCuotas}</Alert>
          <Button
            variant="secondary"
            onClick={() => {
              setErrorCuotas(null)
              setCargandoCuotas(true)
              setRecarga((actual) => actual + 1)
            }}
          >
            Reintentar
          </Button>
        </div>
      )}

      {!cargandoCuotas && !errorCuotas && (
        <form
          className="pago-form"
          onSubmit={guardar}
          noValidate
          aria-busy={guardando}
        >
          {cuotas.length === 0 && (
            <Alert type="info">
              No hay cuotas pendientes o vencidas para cobrar.
            </Alert>
          )}

          {errorGuardado && <Alert type="error">{errorGuardado}</Alert>}

          <fieldset
            className="pago-form__fieldset"
            disabled={guardando || cuotas.length === 0}
          >
            <legend>Datos del pago</legend>

            <SelectField
              name="cuotaId"
              label="Cuota impaga"
              placeholder="Seleccioná una cuota"
              options={opcionesCuotas}
              value={valores.cuotaId}
              error={errores.cuotaId}
              required
              onChange={(event) => seleccionarCuota(event.target.value)}
            />

            <div className="pago-form__grid">
              <FormField
                name="monto"
                label="Monto"
                type="number"
                step="0.01"
                min="0.01"
                value={valores.monto}
                error={errores.monto}
                required
                onChange={(event) => cambiarCampo('monto', event.target.value)}
              />

              <SelectField
                name="medioPago"
                label="Medio de pago"
                placeholder="Seleccioná un medio"
                options={MEDIO_PAGO_OPTIONS}
                value={valores.medioPago}
                error={errores.medioPago}
                required
                onChange={(event) =>
                  cambiarCampo('medioPago', event.target.value)
                }
              />

              <FormField
                name="fechaPago"
                label="Fecha de pago (opcional)"
                type="date"
                value={valores.fechaPago}
                error={errores.fechaPago}
                onChange={(event) =>
                  cambiarCampo('fechaPago', event.target.value)
                }
              />
            </div>
          </fieldset>

          <div className="pago-form__actions">
            <Button
              type="submit"
              loading={guardando}
              disabled={guardando || cuotas.length === 0}
            >
              {guardando ? 'Registrando...' : 'Registrar pago'}
            </Button>

            <Button
              variant="secondary"
              disabled={guardando}
              onClick={() => navigate('/pagos')}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
