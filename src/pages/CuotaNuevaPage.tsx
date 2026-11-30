import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    Alert,
    Button,
    FormField,
    SelectField,
    Spinner,
    type SelectOption,
} from '../components/ui'
import { getAlumnos } from '../services/alumnos'
import { ApiError } from '../services/api'
import { crearCuota } from '../services/cuotas'
import type { Cuota } from '../types/cuota'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import './CuotasPage.css'

type Valores = {
    alumnoId: string
    periodo: string
    monto: string
    fechaVencimiento: string
}

type Errores = Partial<Record<keyof Valores, string>>

const VALORES_INICIALES: Valores = {
    alumnoId: '',
    periodo: '',
    monto: '',
    fechaVencimiento: '',
}

function mensajeError(error: unknown, respaldo: string): string {
    return error instanceof ApiError ? error.message : respaldo
}

// Trae todos los alumnos recorriendo las páginas (el back permite hasta 100 por página).
async function cargarAlumnos(signal: AbortSignal): Promise<SelectOption[]> {
    const opciones: SelectOption[] = []
    let page = 1
    let totalPages = 1

    while (page <= totalPages) {
        const respuesta = await getAlumnos(
            { page, limit: 100, search: '', estado: '' },
            signal,
        )
        respuesta.data.forEach((alumno) =>
            opciones.push({
                value: String(alumno.id),
                label: `${alumno.apellido}, ${alumno.nombre}`,
            }),
        )
        totalPages = respuesta.meta.totalPages
        page++
    }

    return opciones.sort((a, b) => a.label.localeCompare(b.label, 'es'))
}

function validar(valores: Valores): Errores {
    const errores: Errores = {}

    if (!valores.alumnoId) {
        errores.alumnoId = 'Seleccioná un alumno'
    }

    const periodo = valores.periodo.trim()
    if (!periodo) {
        errores.periodo = 'Ingresá el período'
    } else if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
        errores.periodo = 'Ingresá un período válido (AAAA-MM)'
    }

    const montoTexto = valores.monto.trim().replace(',', '.')
    if (!montoTexto) {
        errores.monto = 'Ingresá el monto'
    } else {
        const montoNumero = Number(montoTexto)
        if (!Number.isFinite(montoNumero) || montoNumero <= 0) {
            errores.monto = 'Ingresá un monto mayor a 0'
        } else if (!/^\d+(?:\.\d{1,2})?$/.test(montoTexto)) {
            errores.monto = 'El monto puede tener hasta dos decimales'
        }
    }

    const fecha = valores.fechaVencimiento.trim()
    if (!fecha) {
        errores.fechaVencimiento = 'Ingresá la fecha de vencimiento'
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        errores.fechaVencimiento = 'Ingresá una fecha válida (AAAA-MM-DD)'
    }

    return errores
}

export function CuotaNuevaPage() {
    const navigate = useNavigate()

    const [alumnos, setAlumnos] = useState<SelectOption[]>([])
    const [cargandoAlumnos, setCargandoAlumnos] = useState(true)
    const [errorAlumnos, setErrorAlumnos] = useState<string | null>(null)
    const [recarga, setRecarga] = useState(0)

    const [valores, setValores] = useState<Valores>(VALORES_INICIALES)
    const [errores, setErrores] = useState<Errores>({})
    const [guardando, setGuardando] = useState(false)
    const [errorGuardado, setErrorGuardado] = useState<string | null>(null)
    const [creada, setCreada] = useState<Cuota | null>(null)

    const envioRef = useRef<AbortController | null>(null)

    // Carga los alumnos para el select (y de nuevo al tocar "Reintentar").
    useEffect(() => {
        const controller = new AbortController()

        cargarAlumnos(controller.signal)
            .then((opciones) => {
                if (controller.signal.aborted) return
                setAlumnos(opciones)
                setErrorAlumnos(null)
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return
                setErrorAlumnos(
                    mensajeError(
                        error,
                        'No se pudieron cargar los alumnos. Intentá nuevamente.',
                    ),
                )
            })
            .finally(() => {
                if (!controller.signal.aborted) setCargandoAlumnos(false)
            })

        return () => controller.abort()
    }, [recarga])

    // Si se sale de la pantalla mientras se guarda, cancela el pedido.
    useEffect(() => {
        return () => envioRef.current?.abort()
    }, [])

    function cambiarCampo(campo: keyof Valores, valor: string) {
        setValores((actuales) => ({ ...actuales, [campo]: valor }))
        setErrores((actuales) => ({ ...actuales, [campo]: undefined }))
        setErrorGuardado(null)
    }

    async function guardar(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (guardando) return

        const encontrados = validar(valores)
        setErrores(encontrados)
        if (Object.keys(encontrados).length > 0) return

        const controller = new AbortController()
        envioRef.current = controller
        setGuardando(true)
        setErrorGuardado(null)

        try {
            const resultado = await crearCuota(
                {
                    alumnoId: Number(valores.alumnoId),
                    periodo: valores.periodo.trim(),
                    monto: Number(valores.monto.trim().replace(',', '.')),
                    fechaVencimiento: valores.fechaVencimiento.trim(),
                },
                controller.signal,
            )
            if (controller.signal.aborted) return

            setCreada(resultado)
        } catch (error: unknown) {
            if (controller.signal.aborted) return

            setErrorGuardado(
                mensajeError(error, 'No se pudo crear la cuota. Intentá nuevamente.'),
            )
        } finally {
            if (!controller.signal.aborted) setGuardando(false)
        }
    }

    function crearOtra() {
        setCreada(null)
        setValores(VALORES_INICIALES)
        setErrores({})
        setErrorGuardado(null)
    }

    if (creada) {
        return (
            <section>
                <Link to="/gestion-cuotas" className="back-link">
                    ← Volver al listado
                </Link>

                <h1 className="page-title">Cuota creada</h1>

                <div className="cuota-form">
                    <Alert type="success">
                        Se creó la cuota de {creada.alumno.apellido}, {creada.alumno.nombre}{' '}
                        ({formatPeriodo(creada.periodo)}).
                    </Alert>

                    <p>
                        Monto: <strong>{formatMoney(creada.monto)}</strong> · Vence:{' '}
                        <strong>{formatDate(creada.fechaVencimiento)}</strong>
                    </p>

                    <div className="cuota-form__actions">
                        <Button onClick={() => navigate(`/gestion-cuotas/${creada.id}`)}>
                            Ver cuota
                        </Button>
                        <Button variant="secondary" onClick={crearOtra}>
                            Crear otra cuota
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={() => navigate('/gestion-cuotas')}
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
            <Link to="/gestion-cuotas" className="back-link">
                ← Volver al listado
            </Link>

            <h1 className="page-title">Nueva cuota</h1>
            <p className="page-subtitle">
                Elegí el alumno y cargá el período, el monto y la fecha de vencimiento.
            </p>

            {cargandoAlumnos && <Spinner label="Cargando alumnos..." />}

            {errorAlumnos && (
                <div>
                    <Alert type="error">{errorAlumnos}</Alert>
                    <Button
                        variant="secondary"
                        onClick={() => {
                            setErrorAlumnos(null)
                            setCargandoAlumnos(true)
                            setRecarga((actual) => actual + 1)
                        }}
                    >
                        Reintentar
                    </Button>
                </div>
            )}

            {!cargandoAlumnos && !errorAlumnos && (
                <form
                    className="cuota-form"
                    onSubmit={guardar}
                    noValidate
                    aria-busy={guardando}
                >
                    {errorGuardado && <Alert type="error">{errorGuardado}</Alert>}

                    <fieldset className="cuota-form__fieldset" disabled={guardando}>
                        <legend>Datos de la cuota</legend>

                        <SelectField
                            name="alumnoId"
                            label="Alumno"
                            placeholder="Seleccioná un alumno"
                            options={alumnos}
                            value={valores.alumnoId}
                            error={errores.alumnoId}
                            required
                            onChange={(event) => cambiarCampo('alumnoId', event.target.value)}
                        />

                        <div className="cuota-form__grid">
                            <FormField
                                name="periodo"
                                label="Período"
                                type="month"
                                value={valores.periodo}
                                error={errores.periodo}
                                required
                                onChange={(event) =>
                                    cambiarCampo('periodo', event.target.value)
                                }
                            />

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

                            <FormField
                                name="fechaVencimiento"
                                label="Fecha de vencimiento"
                                type="date"
                                value={valores.fechaVencimiento}
                                error={errores.fechaVencimiento}
                                required
                                onChange={(event) =>
                                    cambiarCampo('fechaVencimiento', event.target.value)
                                }
                            />
                        </div>
                    </fieldset>

                    <div className="cuota-form__actions">
                        <Button type="submit" loading={guardando}>
                            {guardando ? 'Guardando...' : 'Crear cuota'}
                        </Button>
                        <Button
                            variant="secondary"
                            disabled={guardando}
                            onClick={() => navigate('/gestion-cuotas')}
                        >
                            Cancelar
                        </Button>
                    </div>
                </form>
            )}
        </section>
    )
}