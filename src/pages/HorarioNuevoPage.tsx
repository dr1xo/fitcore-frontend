import { useEffect, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import { ApiError } from '../services/api'
import {
  createHorario,
  getClasesParaHorarios,
  type CreateHorarioDTO,
} from '../services/horarios'
import type { Clase } from '../models/clase'
import type { DiaSemana } from '../models/horario'
import './HorarioDetallePage.css'

const DIAS = [
  { value: 'lunes', label: 'Lunes' },
  { value: 'martes', label: 'Martes' },
  { value: 'miercoles', label: 'Miércoles' },
  { value: 'jueves', label: 'Jueves' },
  { value: 'viernes', label: 'Viernes' },
  { value: 'sabado', label: 'Sábado' },
  { value: 'domingo', label: 'Domingo' },
]

export function HorarioNuevoPage() {
  const navigate = useNavigate()

  const [clases, setClases] = useState<Clase[]>([])
  const [loadingClases, setLoadingClases] = useState(true)
  const [errorClases, setErrorClases] = useState<string | null>(null)

  const [claseId, setClaseId] = useState('')
  const [diaSemana, setDiaSemana] = useState<'' | DiaSemana>('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getClasesParaHorarios(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return

        setClases(response)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setErrorClases(
          error instanceof ApiError
            ? error.message
            : 'No se pudieron obtener las clases.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingClases(false)
        }
      })

    return () => controller.abort()
  }, [])

  const opcionesClases = clases.map((clase) => ({
    value: String(clase.id),
    label: clase.nombre,
  }))

  const claseSeleccionada = clases.find((clase) => clase.id === Number(claseId))

  async function guardar(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (guardando || loadingClases || errorClases) return

    setError(null)

    if (!claseSeleccionada) {
      setError('Seleccioná una clase válida.')
      return
    }

    if (!diaSemana || !DIAS.some((dia) => dia.value === diaSemana)) {
      setError('Seleccioná un día de la semana.')
      return
    }

    if (!horaInicio || !horaFin) {
      setError('Completá las horas de inicio y fin.')
      return
    }

    const formatoHora = /^(?:[01]\d|2[0-3]):[0-5]\d$/

    if (!formatoHora.test(horaInicio) || !formatoHora.test(horaFin)) {
      setError('Las horas deben tener el formato HH:MM.')
      return
    }

    if (horaFin <= horaInicio) {
      setError('La hora de fin debe ser posterior a la hora de inicio.')
      return
    }

    const datos: CreateHorarioDTO = {
      claseId: claseSeleccionada.id,
      diaSemana,
      horaInicio,
      horaFin,
    }

    setGuardando(true)

    try {
      await createHorario(datos)

      navigate('/horarios')
    } catch (error: unknown) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo crear el horario.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section>
      <h1 className="page-title">Nuevo horario</h1>

      <p className="page-subtitle">
        Completá los datos para registrar un nuevo horario.
      </p>

      <div className="horario-detalle-toolbar">
        <Button
          type="button"
          variant="secondary"
          disabled={guardando}
          onClick={() => navigate('/horarios')}
        >
          Volver al listado
        </Button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {errorClases && <Alert type="error">{errorClases}</Alert>}

      {loadingClases ? (
        <Spinner />
      ) : !errorClases && clases.length === 0 ? (
        <Alert type="error">
          No hay clases disponibles para registrar un horario.
        </Alert>
      ) : !errorClases ? (
        <form
          className="horario-detalle-card"
          onSubmit={guardar}
          noValidate
          aria-busy={guardando}
        >
          <fieldset className="horario-detalle-fieldset" disabled={guardando}>
            <legend>Datos del horario</legend>

            <div className="horario-detalle-grid">
              <SelectField
                name="claseId"
                label="Clase"
                options={opcionesClases}
                placeholder="Seleccioná una clase"
                value={claseId}
                required
                onChange={(event) => setClaseId(event.target.value)}
              />

              <FormField
                name="profesor"
                label="Profesor"
                value={
                  claseSeleccionada
                    ? `${claseSeleccionada.profesor.nombre} ${claseSeleccionada.profesor.apellido}`
                    : ''
                }
                disabled
              />

              <SelectField
                name="diaSemana"
                label="Día de semana"
                options={DIAS}
                placeholder="Seleccioná un día"
                value={diaSemana}
                required
                onChange={(event) =>
                  setDiaSemana(event.target.value as '' | DiaSemana)
                }
              />

              <FormField
                name="horaInicio"
                label="Hora de inicio"
                type="time"
                value={horaInicio}
                required
                onChange={(event) => setHoraInicio(event.target.value)}
              />

              <FormField
                name="horaFin"
                label="Hora de fin"
                type="time"
                value={horaFin}
                required
                onChange={(event) => setHoraFin(event.target.value)}
              />
            </div>
          </fieldset>

          <div className="horario-detalle-actions">
            <Button type="submit" loading={guardando}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={guardando}
              onClick={() => navigate('/horarios')}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
