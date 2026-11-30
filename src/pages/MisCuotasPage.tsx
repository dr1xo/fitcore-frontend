import { useEffect, useState } from 'react'
import { Alert, Spinner } from '../components/ui'
import { ApiError } from '../services/api'
import { getMisCuotas } from '../services/cuotas'
import { CUOTA_ESTADO_LABEL, type Cuota } from '../types/cuota'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import './AlumnosPage.css'
import './CuotasPage.css'
import './MisCuotasPage.css'

const COLUMNS = [
    'Período',
    'Monto',
    'Vencimiento',
    'Estado',
    'Fecha de pago',
    'Medio de pago',
]

const MEDIO_PAGO_LABEL: Record<string, string> = {
    efectivo: 'Efectivo',
    transferencia: 'Transferencia',
    debito: 'Débito',
    credito: 'Crédito',
}

type Result = { cuotas: Cuota[] } | { error: string }

export function MisCuotasPage() {
    const [result, setResult] = useState<Result | null>(null)

    useEffect(() => {
        const controller = new AbortController()

        getMisCuotas(controller.signal)
            .then((cuotas) => setResult({ cuotas }))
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
    const cuotas = result && 'cuotas' in result ? result.cuotas : []

    const vencidas = cuotas.filter((cuota) => cuota.estado === 'vencida')
    const totalAdeudado = vencidas.reduce((total, cuota) => total + cuota.monto, 0)

    function renderBody() {
        if (loading) {
            return (
                <tr>
                    <td colSpan={COLUMNS.length} className="table__message">
                        <Spinner />
                    </td>
                </tr>
            )
        }

        if (cuotas.length === 0) {
            return (
                <tr>
                    <td colSpan={COLUMNS.length} className="table__message">
                        Todavía no tenés cuotas registradas.
                    </td>
                </tr>
            )
        }

        return cuotas.map((cuota) => (
            <tr
                key={cuota.id}
                className={cuota.estado === 'vencida' ? 'cuota-row--vencida' : undefined}
            >
                <td>{formatPeriodo(cuota.periodo)}</td>
                <td>{formatMoney(cuota.monto)}</td>
                <td>{formatDate(cuota.fechaVencimiento)}</td>
                <td>
                    <span className={`badge badge--${cuota.estado}`}>
                        {CUOTA_ESTADO_LABEL[cuota.estado]}
                    </span>
                </td>
                <td>{cuota.pago ? formatDate(cuota.pago.fechaPago) : '—'}</td>
                <td>
                    {cuota.pago
                        ? (MEDIO_PAGO_LABEL[cuota.pago.medioPago] ?? cuota.pago.medioPago)
                        : '—'}
                </td>
            </tr>
        ))
    }

    return (
        <section>
            <h1 className="page-title">Mis cuotas</h1>
            <p className="page-subtitle">
                Mirá el estado de tus cuotas y tu historial de pagos.
            </p>

            {error ? (
                <Alert type="error">{error}</Alert>
            ) : (
                <>
                    {vencidas.length > 0 && (
                        <Alert type="error">
                            Tenés {vencidas.length}{' '}
                            {vencidas.length === 1 ? 'cuota vencida' : 'cuotas vencidas'} por
                            un total de {formatMoney(totalAdeudado)}.
                        </Alert>
                    )}

                    <div className="data-table">
                        <div className="table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        {COLUMNS.map((column) => (
                                            <th key={column} scope="col">
                                                {column}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>{renderBody()}</tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </section>
    )
}