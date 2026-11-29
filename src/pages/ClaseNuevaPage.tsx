import {
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from 'react'
import { Link } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import { ApiError } from '../services/api'
import {
  crearClase,
  type CrearClaseDTO,
} from '../services/clases'
import { getProfesores } from '../services/profesores'
import type { Profesor } from '../models/profesor'
import type { ClaseDetalle } from '../models/clase'
import type { DiaSemana } from '../models/horario'
import './ClasesPage.css'
import './ClaseNuevaPage.css'

const DIAS: { value: DiaSemana; label: string }[] = [
  { value: 'lunes', label: 'Lunes' },
  { value: 'martes', label: 'Martes' },
  { value: 'miercoles', label: 'Miércoles' },
  { value: 'jueves', label: 'Jueves' },
  { value: 'viernes', label: 'Viernes' },
  { value: 'sabado', label: 'Sábado' },
  { value: 'domingo', label: 'Domingo' },
]

interface HorarioFormulario {
  key: number
  diaSemana: DiaSemana
  horaInicio: string
  horaFin: string
}

function mensajeError(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo conectar con el servidor. Intentá nuevamente.'
}

export function ClaseNuevaPage() {
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('')
  const [cupoMaximo, setCupoMaximo] = useState('')
  const [profesorId, setProfesorId] = useState('')

  const [horarios, setHorarios] = useState<HorarioFormulario[]>([
    {
      key: 1,
      diaSemana: 'lunes',
      horaInicio: '',
      horaFin: '',
    },
  ])

  const [profesores, setProfesores] = useState<Profesor[]>([])
  const [cargandoProfesores, setCargandoProfesores] = useState(true)
  const [errorProfesores, setErrorProfesores] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  const [errores, setErrores] = useState<string[]>([])
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [creada, setCreada] = useState<ClaseDetalle | null>(null)

  const siguienteKey = useRef(2)
  const guardandoRef = useRef(false)
  const envioRef = useRef<AbortController | null>(null)
  const erroresRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function cargar() {
      try {
        const lista: Profesor[] = []
        let page = 1

        while (true) {
          const resultado = await getProfesores(
            {
              page,
              limit: 100,
              search: '',
              especialidad: '',
            },
            controller.signal,
          )

          if (controller.signal.aborted) return

          lista.push(...resultado.data)

          if (page >= resultado.meta.totalPages) break
          page++
        }

        setProfesores(lista)
        setErrorProfesores(null)
      } catch (error: unknown) {
        if (controller.signal.aborted) return
        setErrorProfesores(mensajeError(error))
      } finally {
        if (!controller.signal.aborted) {
          setCargandoProfesores(false)
        }
      }
    }

    void cargar()

    return () => controller.abort()
  }, [retry])

  useEffect(() => {
    return () => envioRef.current?.abort()
  }, [])

  useEffect(() => {
    if (errores.length > 0 || errorGuardado) {
      erroresRef.current?.focus()
    }
  }, [errores, errorGuardado])

  function cambiarHorario(
    key: number,
    cambios: Partial<Omit<HorarioFormulario, 'key'>>,
  ) {
    setHorarios((actuales) =>
      actuales.map((horario) =>
        horario.key === key ? { ...horario, ...cambios } : horario,
      ),
    )
  }

  function agregarHorario() {
    const key = siguienteKey.current++

    setHorarios((actuales) => [
      ...actuales,
      {
        key,
        diaSemana: 'lunes',
        horaInicio: '',
        horaFin: '',
      },
    ])
  }

  async function guardar(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (guardandoRef.current) return

    setErrores([])
    setErrorGuardado(null)

    const problemas: string[] = []
    const cupo = Number(cupoMaximo)
    const profesor = Number(profesorId)
    const formatoHora = /^([01]\d|2[0-3]):[0-5]\d$/

    if (!nombre.trim()) {
      problemas.push('Ingresá el nombre de la clase.')
    }

    if (!tipo.trim()) {
      problemas.push('Ingresá el tipo de clase.')
    }

    if (!Number.isSafeInteger(cupo) || cupo < 1) {
      problemas.push('El cupo máximo debe ser un entero mayor que cero.')
    }

    if (
      !Number.isSafeInteger(profesor) ||
      !profesores.some((item) => item.id === profesor)
    ) {
      problemas.push('Seleccioná un profesor de la lista.')
    }

    if (horarios.length === 0) {
      problemas.push('Agregá al menos un horario.')
    }

    horarios.forEach((horario, indice) => {
      const numero = indice + 1

      if (!DIAS.some((dia) => dia.value === horario.diaSemana)) {
        problemas.push(`Horario ${numero}: seleccioná un día válido.`)
      }

      if (
        !formatoHora.test(horario.horaInicio) ||
        !formatoHora.test(horario.horaFin)
      ) {
        problemas.push(`Horario ${numero}: completá las horas de inicio y fin.`)
      } else if (horario.horaFin <= horario.horaInicio) {
        problemas.push(
          `Horario ${numero}: la hora de fin debe ser posterior al inicio.`,
        )
      }
    })

    if (problemas.length > 0) {
      setErrores(problemas)
      return
    }

    const datos: CrearClaseDTO = {
      nombre: nombre.trim(),
      tipo: tipo.trim(),
      cupoMaximo: cupo,
      profesorId: profesor,
      horarios: horarios.map(({ diaSemana, horaInicio, horaFin }) => ({
        diaSemana,
        horaInicio,
        horaFin,
      })),
    }

    const controller = new AbortController()
    envioRef.current = controller
    guardandoRef.current = true
    setGuardando(true)

    try {
      const resultado = await crearClase(datos, controller.signal)

      if (controller.signal.aborted) return

      setCreada(resultado)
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

  if (creada) {
    return (
      <section className="clases-page">
        <h1 className="page-title">Clase creada</h1>

        <div className="clases-card">
          <p role="status">
            La clase <strong>{creada.nombre}</strong> se creó correctamente.
          </p>

          <p>
            Tiene {creada.cuposDisponibles} cupos disponibles y{' '}
            {creada.horarios.length} horario(s).
          </p>

          <div className="clase-nueva-actions">
            <Link
              className="clases-action"
              to={`/gestion-clases/${creada.id}`}
            >
              Ver clase
            </Link>

            <Link className="clases-action" to="/gestion-clases">
              Volver al listado
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="clases-page">
      <h1 className="page-title">Nueva clase</h1>
      <p className="page-subtitle">
        Completá los datos, elegí un profesor y agregá sus horarios.
      </p>

      {cargandoProfesores && <Spinner />}

      {errorProfesores && (
        <div role="alert">
          <Alert type="error">{errorProfesores}</Alert>

          <button
            className="clases-action"
            type="button"
            onClick={() => {
              setErrorProfesores(null)
              setCargandoProfesores(true)
              setRetry((actual) => actual + 1)
            }}
          >
            Reintentar carga de profesores
          </button>
        </div>
      )}

      {!cargandoProfesores &&
        !errorProfesores &&
        profesores.length === 0 && (
          <Alert type="error">
            No hay profesores disponibles. Registrá un profesor antes de
            crear la clase.
          </Alert>
        )}

      {(errores.length > 0 || errorGuardado) && (
        <div
          ref={erroresRef}
          className="clase-nueva-errors"
          role="alert"
          tabIndex={-1}
        >
          {errores.length > 0 && (
            <>
              <p>Revisá estos datos:</p>
              <ul>
                {errores.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </>
          )}
          {errorGuardado && <p>{errorGuardado}</p>}
        </div>
      )}

      <form onSubmit={guardar} noValidate aria-busy={guardando}>
        <fieldset className="clase-nueva-fieldset" disabled={guardando}>
          <legend className="clase-nueva-legend">Datos de la clase</legend>

          <div className="clases-card clases-detail-grid">
            <FormField
              name="nombre"
              label="Nombre"
              value={nombre}
              required
              onChange={(event) => setNombre(event.target.value)}
            />

            <FormField
              name="tipo"
              label="Tipo de clase"
              value={tipo}
              required
              onChange={(event) => setTipo(event.target.value)}
            />

            <FormField
              name="cupoMaximo"
              label="Cupo máximo"
              type="number"
              min={1}
              step={1}
              value={cupoMaximo}
              required
              onChange={(event) => setCupoMaximo(event.target.value)}
            />

            <SelectField
              name="profesorId"
              label="Profesor"
              placeholder="Seleccioná un profesor"
              value={profesorId}
              required
              options={profesores.map((profesor) => ({
                value: String(profesor.id),
                label: `${profesor.apellido}, ${profesor.nombre}`,
              }))}
              onChange={(event) => setProfesorId(event.target.value)}
            />
          </div>

          <section className="clases-card" aria-labelledby="nueva-horarios">
            <h2 id="nueva-horarios">Horarios</h2>
            <p>La clase debe tener al menos un horario.</p>

            {horarios.map((horario, indice) => (
              <fieldset
                className="clase-nueva-horario"
                key={horario.key}
              >
                <legend>Horario {indice + 1}</legend>

                <div className="clases-detail-grid">
                  <SelectField
                    name={`dia-${horario.key}`}
                    label="Día"
                    options={DIAS}
                    value={horario.diaSemana}
                    required
                    onChange={(event) =>
                      cambiarHorario(horario.key, {
                        diaSemana: event.target.value as DiaSemana,
                      })
                    }
                  />

                  <FormField
                    name={`inicio-${horario.key}`}
                    label="Hora de inicio"
                    type="time"
                    value={horario.horaInicio}
                    required
                    onChange={(event) =>
                      cambiarHorario(horario.key, {
                        horaInicio: event.target.value,
                      })
                    }
                  />

                  <FormField
                    name={`fin-${horario.key}`}
                    label="Hora de fin"
                    type="time"
                    value={horario.horaFin}
                    required
                    onChange={(event) =>
                      cambiarHorario(horario.key, {
                        horaFin: event.target.value,
                      })
                    }
                  />
                </div>

                <button
                  className="clases-action"
                  type="button"
                  disabled={horarios.length === 1}
                  aria-label={`Quitar horario ${indice + 1}`}
                  onClick={() =>
                    setHorarios((actuales) =>
                      actuales.filter((item) => item.key !== horario.key),
                    )
                  }
                >
                  Quitar horario
                </button>
              </fieldset>
            ))}

            <button
              className="clases-action"
              type="button"
              onClick={agregarHorario}
            >
              Agregar horario
            </button>
          </section>

          <div className="clase-nueva-actions">
            <Button
              type="submit"
              loading={guardando}
              disabled={
                guardando ||
                cargandoProfesores ||
                Boolean(errorProfesores) ||
                profesores.length === 0
              }
            >
              {guardando ? 'Creando...' : 'Crear clase'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => window.history.back()}
            >
              Cancelar
            </Button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}