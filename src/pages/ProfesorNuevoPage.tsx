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
import { crearProfesor, type CrearProfesorDTO } from '../services/profesores'
import { getUsuarios } from '../services/usuarios'
import type { Usuario } from '../models/usuario'
import './ProfesorDetallePage.css'

const DATOS_INICIALES: CrearProfesorDTO = {
  usuarioId: 0,
  dni: '',
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  especialidad: '',
}

export function ProfesorNuevoPage() {
  const navigate = useNavigate()

  const [datos, setDatos] = useState<CrearProfesorDTO>(DATOS_INICIALES)
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [loadingUsuarios, setLoadingUsuarios] = useState(true)
  const [errorUsuarios, setErrorUsuarios] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function cargarUsuarios() {
      try {
        const query = {
          page: 1,
          limit: 50,
          search: '',
          perfil: 'Profesor' as const,
        }

        const primeraPagina = await getUsuarios(query, controller.signal)

        const resultado = [...primeraPagina.data]

        for (let page = 2; page <= primeraPagina.meta.totalPages; page++) {
          const response = await getUsuarios(
            { ...query, page },
            controller.signal,
          )

          resultado.push(...response.data)
        }

        if (!controller.signal.aborted) {
          setUsuarios(resultado)
        }
      } catch (error: unknown) {
        if (controller.signal.aborted) return

        setErrorUsuarios(
          error instanceof ApiError
            ? error.message
            : 'No se pudieron obtener los usuarios.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoadingUsuarios(false)
        }
      }
    }

    void cargarUsuarios()

    return () => controller.abort()
  }, [])

  const opcionesUsuarios = usuarios.map((usuario) => ({
    value: String(usuario.id),
    label: `${usuario.nombre} (${usuario.email})`,
  }))

  function cambiarCampo(campo: keyof CrearProfesorDTO, valor: string | number) {
    setDatos((actual) => ({
      ...actual,
      [campo]: valor,
    }))
  }

  function seleccionarUsuario(valor: string) {
    const usuario = usuarios.find((item) => item.id === Number(valor))

    setDatos((actual) => ({
      ...actual,
      usuarioId: usuario?.id ?? 0,
      email: usuario?.email ?? '',
    }))
  }

  async function guardar(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (guardando || loadingUsuarios || errorUsuarios) return

    setError(null)

    if (!usuarios.some((usuario) => usuario.id === datos.usuarioId)) {
      setError('Seleccioná un usuario válido.')
      return
    }

    const datosLimpios: CrearProfesorDTO = {
      usuarioId: datos.usuarioId,
      dni: datos.dni.trim(),
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      email: datos.email.trim(),
      telefono: datos.telefono.trim(),
      especialidad: datos.especialidad.trim(),
    }

    if (!datosLimpios.dni) {
      setError('El DNI es obligatorio.')
      return
    }

    if (!datosLimpios.nombre) {
      setError('El nombre es obligatorio.')
      return
    }

    if (!datosLimpios.apellido) {
      setError('El apellido es obligatorio.')
      return
    }

    if (!datosLimpios.email) {
      setError('El email es obligatorio.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datosLimpios.email)) {
      setError('Ingresá un email válido.')
      return
    }

    if (!datosLimpios.especialidad) {
      setError('La especialidad es obligatoria.')
      return
    }

    setGuardando(true)

    try {
      await crearProfesor(datosLimpios)

      navigate('/profesores')
    } catch (error: unknown) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo crear el profesor.',
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section>
      <h1 className="page-title">Nuevo profesor</h1>

      <p className="page-subtitle">
        Completá los datos para registrar un nuevo profesor.
      </p>

      <div className="profesor-detalle-toolbar">
        <Button
          type="button"
          variant="secondary"
          disabled={guardando}
          onClick={() => navigate('/profesores')}
        >
          Volver al listado
        </Button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {errorUsuarios && <Alert type="error">{errorUsuarios}</Alert>}

      {loadingUsuarios ? (
        <Spinner />
      ) : !errorUsuarios && usuarios.length === 0 ? (
        <Alert type="error">
          No hay usuarios con perfil Profesor disponibles.
        </Alert>
      ) : !errorUsuarios ? (
        <form
          className="profesor-detalle-card"
          onSubmit={guardar}
          noValidate
          aria-busy={guardando}
        >
          <fieldset className="profesor-detalle-fieldset" disabled={guardando}>
            <legend>Datos del profesor</legend>

            <div className="profesor-detalle-grid">
              <SelectField
                name="usuarioId"
                label="Usuario asociado"
                options={opcionesUsuarios}
                placeholder="Seleccioná un usuario"
                value={datos.usuarioId || ''}
                required
                onChange={(event) => seleccionarUsuario(event.target.value)}
              />

              <FormField
                name="dni"
                label="DNI"
                value={datos.dni}
                required
                onChange={(event) => cambiarCampo('dni', event.target.value)}
              />

              <FormField
                name="nombre"
                label="Nombre"
                value={datos.nombre}
                required
                onChange={(event) => cambiarCampo('nombre', event.target.value)}
              />

              <FormField
                name="apellido"
                label="Apellido"
                value={datos.apellido}
                required
                onChange={(event) =>
                  cambiarCampo('apellido', event.target.value)
                }
              />

              <FormField
                name="email"
                label="Email"
                type="email"
                value={datos.email}
                required
                onChange={(event) => cambiarCampo('email', event.target.value)}
              />

              <FormField
                name="telefono"
                label="Teléfono"
                type="tel"
                value={datos.telefono}
                onChange={(event) =>
                  cambiarCampo('telefono', event.target.value)
                }
              />

              <FormField
                name="especialidad"
                label="Especialidad"
                value={datos.especialidad}
                required
                onChange={(event) =>
                  cambiarCampo('especialidad', event.target.value)
                }
              />
            </div>
          </fieldset>

          <div className="profesor-detalle-actions">
            <Button type="submit" loading={guardando}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={guardando}
              onClick={() => navigate('/profesores')}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
