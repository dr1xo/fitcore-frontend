import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  SelectField,
  Spinner,
  type SelectOption,
} from '../components/ui'
import { useForm } from '../hooks/useForm'
import type { Inscripcion } from '../models/inscripcion'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { getClases } from '../services/clases'
import { crearInscripcion } from '../services/inscripciones'
import { required } from '../utils/validators'
import './InscripcionNuevaPage.css'

type Resultado = { inscripcion: Inscripcion; reactivada: boolean }

// Alta de inscripción (solo Administración): elige alumno y clase y llama a POST /inscripciones.
export function InscripcionNuevaPage() {
  const navigate = useNavigate()

  const [alumnos, setAlumnos] = useState<SelectOption[]>([])
  const [clases, setClases] = useState<SelectOption[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorOpciones, setErrorOpciones] = useState<string | null>(null)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  // Se incrementa para volver a pedir alumnos y clases (los cupos cambian al inscribir).
  const [recarga, setRecarga] = useState(0)

  const form = useForm({
    initialValues: { alumnoId: '', claseId: '' },
    rules: {
      alumnoId: [required('Elegí un alumno')],
      claseId: [required('Elegí una clase')],
    },
    onSubmit: async (values) => {
      setResultado(
        await crearInscripcion(Number(values.alumnoId), Number(values.claseId)),
      )
    },
  })

  // Opciones: solo alumnos activos (a uno de baja el back no lo deja inscribirse)
  // y todas las clases, con las que no tienen cupo deshabilitadas.
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getAlumnos(
        { page: 1, limit: 100, search: '', estado: 'activo' },
        controller.signal,
      ),
      getClases({ page: 1, limit: 100, sortBy: 'nombre' }, controller.signal),
    ])
      .then(([respuestaAlumnos, respuestaClases]) => {
        setAlumnos(
          respuestaAlumnos.data
            .map((alumno) => ({
              value: String(alumno.id),
              label: `${alumno.apellido}, ${alumno.nombre}`,
            }))
            .sort((a, b) => a.label.localeCompare(b.label, 'es')),
        )
        setClases(
          respuestaClases.data.map((clase) =>
            clase.cuposDisponibles > 0
              ? {
                  value: String(clase.id),
                  label: `${clase.nombre} (${clase.cuposDisponibles} de ${clase.cupoMaximo} cupos)`,
                }
              : {
                  value: String(clase.id),
                  label: `${clase.nombre} (sin cupo)`,
                  disabled: true,
                },
          ),
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setErrorOpciones(
          error instanceof ApiError
            ? error.message
            : 'No se pudieron cargar los alumnos y las clases.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false)
      })

    return () => controller.abort()
  }, [recarga])

  function inscribirOtro() {
    setResultado(null)
    form.reset()
    setCargando(true)
    setErrorOpciones(null)
    setRecarga((actual) => actual + 1)
  }

  if (resultado) {
    const { inscripcion, reactivada } = resultado
    const alumno = `${inscripcion.alumno.nombre} ${inscripcion.alumno.apellido}`

    return (
      <section>
        <Link to="/inscripciones" className="back-link">
          ← Volver al listado
        </Link>

        <h1 className="page-title">Inscripción guardada</h1>

        <div className="inscripcion-form">
          <Alert type="success">
            {reactivada
              ? `Se reactivó la inscripción de ${alumno} en ${inscripcion.clase.nombre}.`
              : `Se inscribió a ${alumno} en ${inscripcion.clase.nombre}.`}
          </Alert>

          <div className="inscripcion-form__actions">
            <Button
              onClick={() => navigate(`/inscripciones/${inscripcion.id}`)}
            >
              Ver inscripción
            </Button>
            <Button variant="secondary" onClick={inscribirOtro}>
              Nueva inscripción
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/inscripciones')}
            >
              Volver al listado
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section>
      <Link to="/inscripciones" className="back-link">
        ← Volver al listado
      </Link>

      <h1 className="page-title">Nueva inscripción</h1>
      <p className="page-subtitle">
        Elegí el alumno y la clase. Las clases sin cupo no se pueden elegir.
      </p>

      {cargando && <Spinner />}
      {errorOpciones && <Alert type="error">{errorOpciones}</Alert>}

      {!cargando && !errorOpciones && (
        <form
          className="form inscripcion-form"
          onSubmit={form.handleSubmit}
          noValidate
        >
          <SelectField
            label="Alumno"
            options={alumnos}
            placeholder="Elegí un alumno"
            required
            {...form.getFieldProps('alumnoId')}
          />
          <SelectField
            label="Clase"
            options={clases}
            placeholder="Elegí una clase"
            required
            {...form.getFieldProps('claseId')}
          />

          {form.status === 'error' && (
            <Alert type="error">{form.message}</Alert>
          )}

          <div className="inscripcion-form__actions">
            <Button type="submit" loading={form.submitting}>
              Inscribir
            </Button>
            <Button
              variant="secondary"
              disabled={form.submitting}
              onClick={() => navigate('/inscripciones')}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
