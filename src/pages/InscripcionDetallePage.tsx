import {
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import { ApiError } from '../services/api'
import {
  actualizarInscripcion,
  getInscripcion,
  type ActualizarInscripcionDTO,
} from '../services/inscripciones'
import type {
  EstadoInscripcion,
  Inscripcion,
} from '../models/inscripcion'
import './InscripcionDetallePage.css'

interface FormularioInscripcion {
  alumnoId: string
  claseId: string
  fechaInscripcion: string
  estado: EstadoInscripcion
}

const ESTADO_OPTIONS = [
  { value: 'activa', label: 'Activa' },
  { value: 'cancelada', label: 'Cancelada' },
]

function obtenerFormulario(
  inscripcion: Inscripcion,
): FormularioInscripcion {
  return {
    alumnoId: String(inscripcion.alumno.id),
    claseId: String(inscripcion.clase.id),
    fechaInscripcion: inscripcion.fechaInscripcion,
    estado: inscripcion.estado,
  }
}

function mensajeError(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo conectar con el servidor.'
}

export function InscripcionDetallePage() {
  const { id } = useParams()

  const validId =
    id !== undefined &&
    /^[1-9]\d*$/.test(id) &&
    Number.isSafeInteger(Number(id))

  if (!validId || id === undefined) {
    return (
      <section className="inscripcion-detalle">
        <h1 className="page-title">
          Detalle de la inscripción
        </h1>

        <Alert type="error">
          El ID de la inscripción no es válido.
        </Alert>

        <Link
          className="inscripcion-detalle__link"
          to="/"
        >
          Volver al inicio
        </Link>
      </section>
    )
  }

  // Al cambiar de ID se reinicia el estado del formulario.
  return <DetalleInscripcion key={id} id={id} />
}

function DetalleInscripcion({ id }: { id: string }) {
  const [inscripcion, setInscripcion] =
    useState<Inscripcion | null>(null)

  const [datos, setDatos] =
    useState<FormularioInscripcion | null>(null)

  const [loading, setLoading] = useState(true)
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const [errorCarga, setErrorCarga] =
    useState<string | null>(null)

  const [errorGuardado, setErrorGuardado] =
    useState<string | null>(null)

  const [exito, setExito] = useState(false)
  const [retry, setRetry] = useState(0)

  const controllerRef =
    useRef<AbortController | null>(null)

  const guardandoRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller

    getInscripcion(id, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return

        setInscripcion(response)
        setDatos(obtenerFormulario(response))
        setErrorCarga(null)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setErrorCarga(mensajeError(error))
        setLoading(false)
      })

    return () => controller.abort()
  }, [id, retry])

  function reintentar() {
    setLoading(true)
    setErrorCarga(null)
    setRetry((value) => value + 1)
  }

  function cambiarCampo(
    campo: 'alumnoId' | 'claseId' | 'fechaInscripcion',
    valor: string,
  ) {
    setDatos((actual) =>
      actual ? { ...actual, [campo]: valor } : actual,
    )

    setErrorGuardado(null)
    setExito(false)
  }

  function cambiarEstado(valor: string) {
    if (valor !== 'activa' && valor !== 'cancelada') {
      return
    }

    setDatos((actual) =>
      actual ? { ...actual, estado: valor } : actual,
    )

    setErrorGuardado(null)
    setExito(false)
  }

  function iniciarEdicion() {
    if (!inscripcion) return

    setDatos(obtenerFormulario(inscripcion))
    setErrorGuardado(null)
    setExito(false)
    setEditando(true)
  }

  function cancelarEdicion() {
    if (!inscripcion || guardandoRef.current) return

    setDatos(obtenerFormulario(inscripcion))
    setErrorGuardado(null)
    setExito(false)
    setEditando(false)
  }

  async function guardar(
    event: SubmitEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const controller = controllerRef.current

    if (
      !inscripcion ||
      !datos ||
      !editando ||
      guardandoRef.current ||
      !controller ||
      controller.signal.aborted
    ) {
      return
    }

    setErrorGuardado(null)
    setExito(false)

    const alumnoId = Number(datos.alumnoId)
    const claseId = Number(datos.claseId)

    if (
      !Number.isSafeInteger(alumnoId) ||
      alumnoId < 1
    ) {
      setErrorGuardado(
        'El ID del alumno debe ser un entero positivo.',
      )
      return
    }

    if (
      !Number.isSafeInteger(claseId) ||
      claseId < 1
    ) {
      setErrorGuardado(
        'El ID de la clase debe ser un entero positivo.',
      )
      return
    }

    if (!datos.fechaInscripcion) {
      setErrorGuardado(
        'La fecha de inscripción es obligatoria.',
      )
      return
    }

    const payload: ActualizarInscripcionDTO = {
      alumnoId,
      claseId,
      fechaInscripcion: datos.fechaInscripcion,
      estado: datos.estado,
    }

    guardandoRef.current = true
    setGuardando(true)

    try {
      const response = await actualizarInscripcion(
        id,
        payload,
        controller.signal,
      )

      if (controller.signal.aborted) return

      setInscripcion(response)
      setDatos(obtenerFormulario(response))
      setEditando(false)
      setExito(true)
    } catch (error: unknown) {
      if (controller.signal.aborted) return

      setErrorGuardado(mensajeError(error))
    } finally {
      guardandoRef.current = false

      if (!controller.signal.aborted) {
        setGuardando(false)
      }
    }
  }

  return (
    <section className="inscripcion-detalle">
      <h1 className="page-title">
        Detalle de la inscripción
      </h1>

      <p className="page-subtitle">
        Consultá y editá el alumno, la clase, la fecha
        y el estado de la inscripción.
      </p>

      <div className="inscripcion-detalle__toolbar">
        {!guardando && (
          <Link
            className="inscripcion-detalle__link"
            to="/"
          >
            Volver al inicio
          </Link>
        )}
      </div>

      {errorCarga && (
        <div>
          <Alert type="error">{errorCarga}</Alert>

          <Button
            type="button"
            variant="secondary"
            onClick={reintentar}
          >
            Reintentar
          </Button>
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : (
        inscripcion &&
        datos && (
          <>
            {exito && (
              <p
                className="inscripcion-detalle__success"
                role="status"
              >
                Inscripción actualizada correctamente.
              </p>
            )}

            {errorGuardado && (
              <Alert type="error">
                {errorGuardado}
              </Alert>
            )}

            <form
              className="inscripcion-detalle__card"
              onSubmit={guardar}
              aria-busy={guardando}
            >
              <div className="inscripcion-detalle__heading">
                <h2>Inscripción #{inscripcion.id}</h2>

                <span
                  className={`inscripcion-detalle__estado inscripcion-detalle__estado--${inscripcion.estado}`}
                >
                  {inscripcion.estado === 'activa'
                    ? 'Activa'
                    : 'Cancelada'}
                </span>
              </div>

              <fieldset
                className="inscripcion-detalle__fieldset"
                disabled={!editando || guardando}
              >
                <legend>Datos de la inscripción</legend>

                <div className="inscripcion-detalle__grid">
                  <FormField
                    name="id"
                    label="ID de inscripción"
                    type="number"
                    value={inscripcion.id}
                    disabled
                  />

                  <FormField
                    name="alumnoId"
                    label="ID del alumno"
                    type="number"
                    min={1}
                    step={1}
                    value={datos.alumnoId}
                    required
                    onChange={(event) =>
                      cambiarCampo(
                        'alumnoId',
                        event.target.value,
                      )
                    }
                  />

                  <FormField
                    name="claseId"
                    label="ID de la clase"
                    type="number"
                    min={1}
                    step={1}
                    value={datos.claseId}
                    required
                    onChange={(event) =>
                      cambiarCampo(
                        'claseId',
                        event.target.value,
                      )
                    }
                  />

                  <FormField
                    name="fechaInscripcion"
                    label="Fecha de inscripción"
                    type="date"
                    value={datos.fechaInscripcion}
                    required
                    onChange={(event) =>
                      cambiarCampo(
                        'fechaInscripcion',
                        event.target.value,
                      )
                    }
                  />

                  <SelectField
                    name="estado"
                    label="Estado"
                    options={ESTADO_OPTIONS}
                    value={datos.estado}
                    required
                    onChange={(event) =>
                      cambiarEstado(event.target.value)
                    }
                  />
                </div>
              </fieldset>

              <dl className="inscripcion-detalle__resumen">
                <div>
                  <dt>Alumno guardado</dt>
                  <dd>
                    {inscripcion.alumno.apellido},{' '}
                    {inscripcion.alumno.nombre}
                  </dd>
                </div>

                <div>
                  <dt>Clase guardada</dt>
                  <dd>{inscripcion.clase.nombre}</dd>
                </div>
              </dl>

              {editando && (
                <p className="inscripcion-detalle__ayuda">
                  El alumno y la clase deben existir.
                  Activar una inscripción requiere un
                  alumno activo y un lugar disponible.
                </p>
              )}

              <div className="inscripcion-detalle__actions">
                {editando ? (
                  <>
                    <Button
                      key="guardar"
                      type="submit"
                      loading={guardando}
                      disabled={guardando}
                    >
                      {guardando
                        ? 'Guardando...'
                        : 'Guardar'}
                    </Button>

                    <Button
                      key="cancelar"
                      type="button"
                      variant="secondary"
                      disabled={guardando}
                      onClick={cancelarEdicion}
                    >
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <Button
                    key="editar"
                    type="button"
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
          </>
        )
      )}
    </section>
  )
}