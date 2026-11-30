import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import { getCuotas, type CuotasQuery } from '../services/cuotas'
import { CUOTA_ESTADO_LABEL, type Cuota } from '../types/cuota'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import { Button } from './ui'

interface Props {
  query: CuotasQuery
  disabled?: boolean
}

const MEDIO_PAGO_LABEL: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  debito: 'Débito',
  credito: 'Crédito',
}

export function ExportarCuotasButton({ query, disabled = false }: Props) {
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

    // Conserva los filtros elegidos al iniciar la exportación.
    const consulta = { ...query, page: 1, limit: 100 }

    try {
      const cuotas: Cuota[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getCuotas(
          { ...consulta, page },
          controller.signal,
        )

        if (controller.signal.aborted) return

        cuotas.push(...response.data)
        totalPages = response.meta.totalPages
        page++
      } while (page <= totalPages)

      if (cuotas.length === 0) {
        setMensaje('No hay cuotas para exportar con esos filtros.')
        return
      }

      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])

      if (controller.signal.aborted) return

      const fecha = new Date()
      const montoTotal = cuotas.reduce((suma, cuota) => suma + cuota.monto, 0)
      const documento = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      documento.setProperties({
        title: 'FitCore - Reporte de cuotas',
        author: 'FitCore',
      })

      documento.setFont('helvetica', 'bold')
      documento.setFontSize(20)
      documento.setTextColor(230, 18, 70)
      documento.text('FitCore', 14, 18)

      documento.setFontSize(14)
      documento.setTextColor(30, 41, 59)
      documento.text('Reporte de cuotas', 14, 27)

      documento.setFont('helvetica', 'normal')
      documento.setFontSize(9)
      documento.text(
        `Generado: ${fecha.toLocaleString('es-AR')} | Cuotas: ${cuotas.length} | Total: ${formatMoney(montoTotal)}`,
        14,
        35,
      )

      const filtros = [
        consulta.alumnoId ? `Alumno ID: ${consulta.alumnoId}` : '',
        consulta.periodo ? `Período: ${formatPeriodo(consulta.periodo)}` : '',
        consulta.estado ? `Estado: ${CUOTA_ESTADO_LABEL[consulta.estado]}` : '',
      ].filter(Boolean)

      const lineasFiltros = documento.splitTextToSize(
        filtros.length > 0
          ? `Filtros: ${filtros.join(' | ')}`
          : 'Filtros: todas las cuotas',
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
            'Alumno',
            'Período',
            'Monto',
            'Vencimiento',
            'Estado',
            'Fecha de pago',
            'Medio de pago',
          ],
        ],
        body: cuotas.map((cuota) => [
          cuota.id,
          `${cuota.alumno.apellido}, ${cuota.alumno.nombre}`,
          formatPeriodo(cuota.periodo),
          formatMoney(cuota.monto),
          formatDate(cuota.fechaVencimiento),
          CUOTA_ESTADO_LABEL[cuota.estado],
          cuota.pago ? formatDate(cuota.pago.fechaPago) : '—',
          cuota.pago
            ? (MEDIO_PAGO_LABEL[cuota.pago.medioPago] ?? cuota.pago.medioPago)
            : '—',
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

      documento.save(`FitCore-cuotas-${fechaArchivo}.pdf`)
      setMensaje(`PDF generado con ${cuotas.length} cuotas.`)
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
    <div className="cuotas-export">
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
