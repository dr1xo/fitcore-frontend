import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    Alert,
    Button,
    FormField,
    FormMessage,
    SelectField,
    Spinner,
    type SelectOption,
} from '../components/ui'
import { useForm } from '../hooks/useForm'
import { ApiError } from '../services/api'
import { createAlumno, getUsuariosSinAlumno } from '../services/alumnos'
import { email, maxLength, pattern, required } from '../utils/validators'
import './AlumnosPage.css'

// Los valores de un formulario son siempre texto.
type AlumnoNuevoValues = {
    usuarioId: string
    nombre: string
    apellido: string
    dni: string
    email: string
    telefono: string
}

type UsuariosResult = { options: SelectOption[] } | { error: string }

const INITIAL_VALUES: AlumnoNuevoValues = {
    usuarioId: '',
    nombre: '',
    apellido: '',
    dni: '',
    email: '',
    telefono: '',
}

export function AlumnoNuevoPage() {
    const navigate = useNavigate()
    const [usuarios, setUsuarios] = useState<UsuariosResult | null>(null)

    // Carga los usuarios con perfil Alumno que todavía no tienen alumno asociado.
    useEffect(() => {
        const controller = new AbortController()

        getUsuariosSinAlumno(controller.signal)
            .then((lista) =>
                setUsuarios({
                    options: lista.map((usuario) => ({
                        value: String(usuario.id),
                        label: `${usuario.nombre} (${usuario.email})`,
                    })),
                }),
            )
            .catch((error: unknown) => {
                if (controller.signal.aborted) return
                const message =
                    error instanceof ApiError
                        ? error.message
                        : 'No se pudo conectar con el servidor.'
                setUsuarios({ error: message })
            })

        return () => controller.abort()
    }, [])

    const form = useForm<AlumnoNuevoValues>({
        initialValues: INITIAL_VALUES,
        rules: {
            usuarioId: [required('Elegí el usuario asociado al alumno')],
            nombre: [
                required('Ingresá el nombre del alumno'),
                maxLength(50, 'El nombre puede tener hasta 50 caracteres'),
            ],
            apellido: [
                required('Ingresá el apellido del alumno'),
                maxLength(50, 'El apellido puede tener hasta 50 caracteres'),
            ],
            dni: [
                required('Ingresá el DNI del alumno'),
                pattern(
                    /^\d{7,8}$/,
                    'El DNI debe tener 7 u 8 números, sin puntos ni espacios',
                ),
            ],
            email: [
                required('Ingresá el email del alumno'),
                email('Ingresá un email válido, por ejemplo nombre@mail.com'),
            ],
            telefono: [
                pattern(
                    /^[\d\s()+-]+$/,
                    'Solo se permiten números, espacios, +, - y paréntesis',
                ),
            ],
        },
        onSubmit: async (values) => {
            try {
                const creado = await createAlumno({
                    usuarioId: Number(values.usuarioId),
                    dni: values.dni.trim(),
                    nombre: values.nombre.trim(),
                    apellido: values.apellido.trim(),
                    email: values.email.trim(),
                    telefono: values.telefono.trim(),
                })
                navigate(`/gestion-alumnos/${creado.id}`)
            } catch (error) {
                // useForm muestra este mensaje: el del back (400, 409), o uno propio si no hubo respuesta.
                throw new Error(
                    error instanceof ApiError
                        ? error.message
                        : 'No se pudo guardar el alumno.',
                )
            }
        },
    })

    const loading = usuarios === null
    const error = usuarios && 'error' in usuarios ? usuarios.error : null
    const options = usuarios && 'options' in usuarios ? usuarios.options : []

    return (
        <section>
            <Link to="/gestion-alumnos" className="back-link">
                ← Volver al listado
            </Link>

            <h1 className="page-title">Nuevo alumno</h1>
            <p className="page-subtitle">
                Completá los datos para dar de alta un alumno. Los campos con * son
                obligatorios.
            </p>

            {loading && <Spinner />}
            {!loading && error && <Alert type="error">{error}</Alert>}

            {!loading && !error && options.length === 0 && (
                <Alert type="info">
                    No hay usuarios con perfil Alumno disponibles. Para dar de alta un
                    alumno, primero la persona tiene que registrarse como usuario.
                </Alert>
            )}

            {!loading && !error && options.length > 0 && (
                <form className="alumno-form" onSubmit={form.handleSubmit} noValidate>
                    <fieldset
                        className="alumno-form__fieldset"
                        disabled={form.submitting}
                    >
                        <legend>Datos del alumno</legend>

                        <div className="alumno-form__grid">
                            <SelectField
                                label="Usuario asociado"
                                required
                                placeholder="Elegí un usuario"
                                options={options}
                                {...form.getFieldProps('usuarioId')}
                            />
                            <FormField
                                label="DNI"
                                required
                                inputMode="numeric"
                                {...form.getFieldProps('dni')}
                            />
                            <FormField
                                label="Nombre"
                                required
                                {...form.getFieldProps('nombre')}
                            />
                            <FormField
                                label="Apellido"
                                required
                                {...form.getFieldProps('apellido')}
                            />
                            <FormField
                                label="Email"
                                type="email"
                                required
                                {...form.getFieldProps('email')}
                            />
                            <FormField
                                label="Teléfono"
                                type="tel"
                                {...form.getFieldProps('telefono')}
                            />
                        </div>
                    </fieldset>

                    <FormMessage status={form.status} message={form.message} />

                    <div className="alumno-form__actions">
                        <Button type="submit" loading={form.submitting}>
                            {form.submitting ? 'Guardando...' : 'Guardar alumno'}
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={form.submitting}
                            onClick={() => navigate('/gestion-alumnos')}
                        >
                            Cancelar
                        </Button>
                    </div>
                </form>
            )}
        </section>
    )
}