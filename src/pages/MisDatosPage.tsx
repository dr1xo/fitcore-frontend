import { useEffect, useState } from 'react'
import { Alert, Spinner } from '../components/ui'
import { ApiError } from '../services/api'
import { getMiAlumno } from '../services/alumnos'
import type { Alumno, AlumnoEstado } from '../types/alumno'
import { formatDate } from '../utils/format'
import './MisDatosPage.css'

const ESTADO_LABEL: Record<AlumnoEstado, string> = {
    activo: 'Activo',
    baja: 'Baja',
}

type Result = { alumno: Alumno | null } | { error: string }

export function MisDatosPage() {
    const [result, setResult] = useState<Result | null>(null)

    useEffect(() => {
        const controller = new AbortController()

        getMiAlumno(controller.signal)
            .then((alumno) => setResult({ alumno }))
            .catch((error: unknown) => {
                if (controller.signal.aborted) return
                const message =
                    error instanceof ApiError
                        ? error.message
                        : 'No se pudo conectar con el servidor.'
                setResult({ error: message })
            })

        return () => controller.abort()
    }, [])

    const loading = result === null
    const error = result && 'error' in result ? result.error : null
    const alumno = result && 'alumno' in result ? result.alumno : null

    return (
        <section>
            <h1 className="page-title">Mis datos</h1>
            <p className="page-subtitle">Tus datos personales en FitCore.</p>

            {loading && <Spinner />}
            {!loading && error && <Alert type="error">{error}</Alert>}

            {!loading && !error && !alumno && (
                <Alert type="info">
                    Tu usuario todavía no tiene datos de alumno cargados. Consultá en
                    recepción.
                </Alert>
            )}

            {alumno && (
                <dl className="mis-datos">
                    <div>
                        <dt>Nombre</dt>
                        <dd>{alumno.nombre}</dd>
                    </div>
                    <div>
                        <dt>Apellido</dt>
                        <dd>{alumno.apellido}</dd>
                    </div>
                    <div>
                        <dt>DNI</dt>
                        <dd>{alumno.dni}</dd>
                    </div>
                    <div>
                        <dt>Email</dt>
                        <dd>{alumno.email}</dd>
                    </div>
                    <div>
                        <dt>Teléfono</dt>
                        <dd>{alumno.telefono || '—'}</dd>
                    </div>
                    <div>
                        <dt>Fecha de alta</dt>
                        <dd>{formatDate(alumno.fechaAlta)}</dd>
                    </div>
                    <div>
                        <dt>Estado</dt>
                        <dd>
                            <span className={`mis-datos__estado mis-datos__estado--${alumno.estado}`}>
                                {ESTADO_LABEL[alumno.estado]}
                            </span>
                        </dd>
                    </div>
                </dl>
            )}
        </section>
    )
}