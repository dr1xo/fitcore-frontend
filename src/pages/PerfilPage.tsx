import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, FormField, Spinner } from '../components/ui'
import { useSession } from '../hooks/useSession'
import { ApiError } from '../services/api'
import {
  actualizarMiPerfil,
  getMiPerfil,
  type ActualizarMiPerfilDTO,
  type MiPerfil,
} from '../services/auth'
import { email, minLength, required } from '../utils/validators'
import './PerfilPage.css'

type Valores = {
  nombre: string
  email: string
  password: string
}

type Errores = Partial<Record<keyof Valores, string>>

const REGLAS = {
  nombre: [required('Ingresá tu nombre')],
  email: [required('Ingresá tu email'), email()],
  // Opcional: solo se valida si se escribe algo.
  password: [minLength(8, 'La contraseña debe tener al menos 8 caracteres')],
}

function valoresDe(perfil: MiPerfil): Valores {
  return { nombre: perfil.nombre, email: perfil.email, password: '' }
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

function fichaDe(perfil: MiPerfil): string | null {
  if (perfil.alumnoId !== undefined)
    return `Ficha de alumno #${perfil.alumnoId}`
  if (perfil.profesorId !== undefined)
    return `Ficha de profesor #${perfil.profesorId}`
  return null
}

// Mi perfil: datos del usuario logueado (GET /auth/me) y edición (PUT /auth/me).
export function PerfilPage() {
  const { actualizarUsuario } = useSession()

  const [perfil, setPerfil] = useState<MiPerfil | null>(null)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [valores, setValores] = useState<Valores | null>(null)
  const [errores, setErrores] = useState<Errores>({})
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getMiPerfil(controller.signal)
      .then((datos) => {
        setPerfil(datos)
        setValores(valoresDe(datos))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setErrorCarga(
          error instanceof ApiError
            ? error.message
            : 'No se pudo conectar con el servidor.',
        )
      })

    return () => controller.abort()
  }, [])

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
    if (!perfil) return
    setValores(valoresDe(perfil))
    setErrores({})
    setEditando(false)
    setError(null)
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!perfil || !valores || !editando || guardando) return

    const encontrados = validar(valores)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    const datos: ActualizarMiPerfilDTO = {
      nombre: valores.nombre.trim(),
      email: valores.email.trim(),
    }
    if (valores.password) datos.password = valores.password

    setGuardando(true)
    setError(null)

    try {
      const actualizado = await actualizarMiPerfil(datos)
      setPerfil(actualizado)
      setValores(valoresDe(actualizado))
      setEditando(false)
      setExito('Tus datos se actualizaron correctamente')
      // Así el header muestra el nombre nuevo sin volver a iniciar sesión.
      actualizarUsuario({
        id: actualizado.id,
        nombre: actualizado.nombre,
        email: actualizado.email,
        perfil: actualizado.perfil,
        activo: actualizado.activo,
      })
    } catch (error: unknown) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'No se pudieron guardar tus datos.',
      )
    } finally {
      setGuardando(false)
    }
  }

  const ficha = perfil ? fichaDe(perfil) : null

  return (
    <section>
      <h1 className="page-title">Mi perfil</h1>
      <p className="page-subtitle">Consultá y editá tus datos personales.</p>

      {!perfil && !errorCarga && <Spinner />}
      {errorCarga && <Alert type="error">{errorCarga}</Alert>}
      {error && <Alert type="error">{error}</Alert>}
      {exito && <Alert type="success">{exito}</Alert>}

      {perfil && valores && (
        <form className="perfil-card" onSubmit={guardar} noValidate>
          <fieldset
            className="perfil-fieldset"
            disabled={!editando || guardando}
          >
            <legend>Tus datos</legend>

            <div className="perfil-grid">
              <FormField
                name="nombre"
                label="Nombre"
                value={valores.nombre}
                error={errores.nombre}
                required
                autoComplete="name"
                onChange={(event) => cambiar('nombre', event.target.value)}
              />
              <FormField
                name="email"
                label="Email"
                type="email"
                value={valores.email}
                error={errores.email}
                required
                autoComplete="email"
                onChange={(event) => cambiar('email', event.target.value)}
              />
              {editando && (
                <FormField
                  name="password"
                  label="Nueva contraseña (opcional)"
                  type="password"
                  value={valores.password}
                  error={errores.password}
                  autoComplete="new-password"
                  placeholder="Dejala vacía para no cambiarla"
                  onChange={(event) => cambiar('password', event.target.value)}
                />
              )}
            </div>
          </fieldset>

          <dl className="perfil-datos">
            <div>
              <dt>Perfil</dt>
              <dd>{perfil.perfil}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd>{perfil.activo ? 'Activo' : 'Inactivo'}</dd>
            </div>
            {ficha && (
              <div>
                <dt>Ficha asociada</dt>
                <dd>{ficha}</dd>
              </div>
            )}
          </dl>

          <div className="perfil-actions">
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
    </section>
  )
}
