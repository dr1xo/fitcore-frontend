import { useEffect, useRef, useState } from 'react'
import { getAlumnos, type AlumnosQuery } from '../services/alumnos'
import { ApiError } from '../services/api'
import type { Alumno, AlumnoEstado } from '../types/alumno'
import { formatDate } from '../utils/format'
import { Button } from './ui'

interface Props {
    query: AlumnosQuery
    disabled?: boolean
}

const ESTADO_LABEL: Record<AlumnoEstado, string> = {
    activo: 'Activo',
    baja: 'Baja',
}

// Reporte PDF de alumnos con los filtros del listado (mismo formato que los otros reportes).
export function ExportarAlumnosButton({ query, disabled = false }: Props) {
    const [exportando, setExportando] = useState(false)
    const [mensaje, setMensaje] = useState('')
    const controllerRef = useRef<AbortController | null>(null)

    useEffect(() => {
        return () => controllerRef.current?.abort()
    }, [])

    async function exportar() {
        if (controllerRef.current || disabled) return

        const controller = new AbortController()
        controllerRef.current = controller
        setExportando(true)
        setMensaje('')

        // Conserva los filtros elegidos al iniciar la exportación y trae todas las páginas.
        const consulta = { ...query, page: 1, limit: 100 }

        try {
            const alumnos: Alumno[] = []
            let page = 1
            let totalPages = 1

            do {
                const response = await getAlumnos(
                    { ...consulta, page },
                    controller.signal,
                )

                if (controller.signal.aborted) return

                alumnos.push(...response.data)
                totalPages = response.meta.totalPages
                page++
            } while (page <= totalPages)

            if (alumnos.length === 0) {
                setMensaje('No hay alumnos para exportar con esos filtros.')
                return
            }

            const [{ jsPDF }, { autoTable }] = await Promise.all([
                import('jspdf'),
                import('jspdf-autotable'),
            ])

            if (controller.signal.aborted) return

            const fecha = new Date()
            const activos = alumnos.filter(
                (alumno) => alumno.estado === 'activo',
            ).length
            const documento = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'a4',
            })

            documento.setProperties({
                title: 'FitCore - Reporte de alumnos',
                author: 'FitCore',
            })

            documento.setFont('helvetica', 'bold')
            documento.setFontSize(20)
            documento.setTextColor(230, 18, 70)
            documento.text('FitCore', 14, 18)

            documento.setFontSize(14)
            documento.setTextColor(30, 41, 59)
            documento.text('Reporte de alumnos', 14, 27)

            documento.setFont('helvetica', 'normal')
            documento.setFontSize(9)
            documento.text(
                `Generado: ${fecha.toLocaleString('es-AR')} | Alumnos: ${alumnos.length} | Activos: ${activos}`,
                14,
                35,
            )

            const filtros = [
                consulta.search ? `Búsqueda: ${consulta.search}` : '',
                consulta.estado ? `Estado: ${ESTADO_LABEL[consulta.estado]}` : '',
            ].filter(Boolean)

            const lineasFiltros = documento.splitTextToSize(
                filtros.length > 0
                    ? `Filtros: ${filtros.join(' | ')}`
                    : 'Filtros: todos los alumnos',
                269,
            ) as string[]

            documento.text(lineasFiltros, 14, 42)

            const inicioTabla = 42 + lineasFiltros.length * 4.5 + 3

            autoTable(documento, {
                startY: inicioTabla,
                margin: { top: 15, right: 14, bottom: 17, left: 14 },
                head: [
                    [
                        'ID',
                        'DNI',
                        'Apellido',
                        'Nombre',
                        'Email',
                        'Teléfono',
                        'Fecha de alta',
                        'Estado',
                    ],
                ],
                body: alumnos.map((alumno) => [
                    alumno.id,
                    alumno.dni,
                    alumno.apellido,
                    alumno.nombre,
                    alumno.email,
                    alumno.telefono,
                    formatDate(alumno.fechaAlta),
                    ESTADO_LABEL[alumno.estado],
                ]),
                theme: 'striped',
                styles: {
                    font: 'helvetica',
                    fontSize: 9,
                    cellPadding: 3,
                    overflow: 'linebreak',
                },
                headStyles: {
                    fillColor: [230, 18, 70],
                    textColor: [255, 255, 255],
                },
                alternateRowStyles: {
                    fillColor: [245, 246, 248],
                },
            })

            const paginas = documento.getNumberOfPages()

            for (let pagina = 1; pagina <= paginas; pagina++) {
                documento.setPage(pagina)
                documento.setFontSize(8)
                documento.setTextColor(100)
                documento.text(
                    `FitCore | Página ${pagina} de ${paginas}`,
                    14,
                    documento.internal.pageSize.getHeight() - 8,
                )
            }

            const fechaArchivo = [
                fecha.getFullYear(),
                String(fecha.getMonth() + 1).padStart(2, '0'),
                String(fecha.getDate()).padStart(2, '0'),
            ].join('-')

            documento.save(`FitCore-alumnos-${fechaArchivo}.pdf`)
            setMensaje(`PDF generado con ${alumnos.length} alumnos.`)
        } catch (error: unknown) {
            if (controller.signal.aborted) return

            setMensaje(
                error instanceof ApiError
                    ? error.message
                    : 'No se pudo generar el reporte. Intentá nuevamente.',
            )
        } finally {
            if (controllerRef.current === controller) {
                controllerRef.current = null

                if (!controller.signal.aborted) {
                    setExportando(false)
                }
            }
        }
    }

    return (
        <div className="alumnos-export">
            <Button
                variant="secondary"
                type="button"
                disabled={disabled || exportando}
                aria-busy={exportando}
                onClick={() => void exportar()}
            >
                {exportando ? 'Generando PDF…' : 'Exportar PDF'}
            </Button>

            <p role="status" aria-live="polite">
                {mensaje}
            </p>
        </div>
    )
}