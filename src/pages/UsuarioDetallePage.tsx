import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Button,
  FormField,
  SelectField,
  Spinner,
} from '../components/ui'
import { useProfile } from '../hooks/useProfile'
import type { PerfilUsuario, Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import {
  actualizarUsuario,
  cambiarPerfil,
  getUsuario,
} from '../services/usuarios'
import { email, required } from '../utils/validators'
import './UsuarioDetallePage.css'

// Los valores del formulario son texto; "activo" se guarda como 'true' o 'false'.
type Valores = {
  nombre: string
  email: string
  perfil: string
  activo: string
}

type Errores = Partial<Record<keyof Valores, string>>

const PERFILES = [
  { value: 'Alumno', label: 'Alumno' },
  { value: 'Profesor', label: 'Profesor' },
  { value: 'Administración', label: 'Administración' },
]

const ESTADOS = [
  { value: 'true', label: 'Activo' },
  { value: 'false', label: 'Inactivo' },
]

const REGLAS = {
  nombre: [required('Ingresá el nombre')],
  email: [required('Ingresá el email'), email()],
  perfil: [required('Elegí un perfil')],
  activo: [required('Elegí un estado')],
}

function valoresDe(usuario: Usuario): Valores {
  return {
    nombre: usuario.nombre,
    email: usuario.email,
    perfil: usuario.perfil,
    activo: String(usuario.activo),
  }
}

function validar(valores: Valores): Errores {
  const errores: Errores = {}

  for (const campo of Object.keys(REGLAS) as (keyof Valores)[]) {
    for (const regla of REGLAS[campo]) {
      const mensaje = regla(valores[campo], valores)
      if (mensaje) {
        errores[campo] = mensaje
        break
      }
    }
  }

  return errores
}

type Carga = { id: string; usuario: Usuario } | { id: string; error: string }

export function UsuarioDetallePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const [carga, setCarga] = useState<Carga | null>(null)
  const [valores, setValores] = useState<Valores | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const { profile } = useProfile()
  // Perfil elegido en el bloque "Perfil y permisos" ('' = todavía no se tocó).
  const [nuevoPerfil, setNuevoPerfil] = useState('')
  const [cambiandoPerfil, setCambiandoPerfil] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    getUsuario(id, controller.signal)
      .then((usuario) => {
        setCarga({ id, usuario })
        setValores(valoresDe(usuario))
        setNuevoPerfil(usuario.perfil)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setCarga({
          id,
          error:
            error instanceof ApiError
              ? error.message
              : 'No se pudo conectar con el servidor.',
        })
      })

    return () => controller.abort()
  }, [id])

  const loading = carga === null || carga.id !== id
  const usuario = !loading && carga && 'usuario' in carga ? carga.usuario : null
  const errorCarga = !loading && carga && 'error' in carga ? carga.error : null

  function cambiar(campo: keyof Valores, valor: string) {
    setValores((actuales) =>
      actuales ? { ...actuales, [campo]: valor } : actuales,
    )
    setErrores((actuales) => ({ ...actuales, [campo]: undefined }))
  }

  function iniciarEdicion() {
    setEditando(true)
    setError(null)
    setExito(null)
  }

  function cancelarEdicion() {
    if (!usuario) return
    setValores(valoresDe(usuario))
    setErrores({})
    setEditando(false)
    setError(null)
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!usuario || !valores || !editando || guardando) return

    const encontrados = validar(valores)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setGuardando(true)
    setError(null)

    try {
      const actualizado = await actualizarUsuario(usuario.id, {
        nombre: valores.nombre.trim(),
        email: valores.email.trim(),
        // El perfil se cambia en "Perfil y permisos"; acá se manda el actual.
        perfil: usuario.perfil,
        activo: valores.activo === 'true',
      })

      setCarga({ id, usuario: actualizado })
      setValores(valoresDe(actualizado))
      setNuevoPerfil(actualizado.perfil)
      setEditando(false)
      setExito('Usuario actualizado correctamente')
    } catch (error: unknown) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo guardar el usuario.',
      )
    } finally {
      setGuardando(false)
    }
  }

  async function confirmarCambioDePerfil() {
    if (!usuario || !nuevoPerfil || nuevoPerfil === usuario.perfil) return

    const confirmado = window.confirm(
      `¿Cambiar el perfil de ${usuario.nombre} de ${usuario.perfil} a ${nuevoPerfil}? Esto cambia lo que puede ver y hacer en el sistema.`,
    )
    if (!confirmado) return

    setCambiandoPerfil(true)
    setError(null)
    setExito(null)

    try {
      const actualizado = await cambiarPerfil(
        usuario.id,
        nuevoPerfil as PerfilUsuario,
      )
      setCarga({ id, usuario: actualizado })
      setValores(valoresDe(actualizado))
      setNuevoPerfil(actualizado.perfil)
      setExito('Perfil actualizado correctamente')
    } catch (error: unknown) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cambiar el perfil.',
      )
    } finally {
      setCambiandoPerfil(false)
    }
  }

  return (
    <section>
      <h1 className="page-title">Detalle del usuario</h1>
      <p className="page-subtitle">
        Consultá y editá los datos del usuario seleccionado.
      </p>

      <div className="usuario-detalle-toolbar">
        <Button
          variant="secondary"
          onClick={() => navigate('/usuarios')}
          disabled={guardando}
        >
          Volver al listado
        </Button>
      </div>

      {loading && <Spinner />}
      {errorCarga && <Alert type="error">{errorCarga}</Alert>}
      {error && <Alert type="error">{error}</Alert>}
      {exito && <Alert type="success">{exito}</Alert>}

      {usuario && valores && (
        <form className="usuario-detalle-card" onSubmit={guardar} noValidate>
          <fieldset
            className="usuario-detalle-fieldset"
            disabled={!editando || guardando}
          >
            <legend>Datos del usuario</legend>

            <div className="usuario-detalle-grid">
              <FormField name="id" label="ID" value={usuario.id} disabled />
              <FormField
                name="nombre"
                label="Nombre"
                value={valores.nombre}
                error={errores.nombre}
                required
                onChange={(event) => cambiar('nombre', event.target.value)}
              />
              <FormField
                name="email"
                label="Email"
                type="email"
                value={valores.email}
                error={errores.email}
                required
                onChange={(event) => cambiar('email', event.target.value)}
              />
              <SelectField
                name="perfil"
                label="Perfil"
                options={PERFILES}
                value={valores.perfil}
                // Solo lectura: se cambia en "Perfil y permisos", con confirmación.
                disabled
              />
              <SelectField
                name="activo"
                label="Estado"
                options={ESTADOS}
                value={valores.activo}
                error={errores.activo}
                required
                onChange={(event) => cambiar('activo', event.target.value)}
              />
            </div>
          </fieldset>

          <div className="usuario-detalle-actions">
            {editando ? (
              <>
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
              </>
            ) : (
              <Button key="editar" onClick={iniciarEdicion}>
                Editar
              </Button>
            )}
          </div>
        </form>
      )}

      {usuario && profile === 'administracion' && (
        <section className="usuario-detalle-card">
          <h2 className="usuario-detalle-subtitulo">Perfil y permisos</h2>
          <p className="usuario-detalle-ayuda">
            El perfil define a qué secciones puede entrar el usuario. Perfil
            actual: <strong>{usuario.perfil}</strong>.
          </p>

          <div className="usuario-detalle-perfil">
            <SelectField
              name="nuevoPerfil"
              label="Nuevo perfil"
              options={PERFILES}
              value={nuevoPerfil}
              disabled={cambiandoPerfil || editando}
              onChange={(event) => setNuevoPerfil(event.target.value)}
            />
            <Button
              loading={cambiandoPerfil}
              disabled={
                editando || !nuevoPerfil || nuevoPerfil === usuario.perfil
              }
              onClick={confirmarCambioDePerfil}
            >
              Cambiar perfil
            </Button>
          </div>
        </section>
      )}
    </section>
  )
}
