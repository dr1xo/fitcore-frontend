import { useEffect, useRef, useState } from 'react'
import type { MedioPago, Pago } from '../models/pago'
import { ApiError } from '../services/api'
import { getPagos, type PagosQuery } from '../services/pagos'
import { formatDate, formatMoney, formatPeriodo } from '../utils/format'
import { Button } from './ui'

interface Props {
  query: PagosQuery
  esAdmin?: boolean
  disabled?: boolean
}

const MEDIO_PAGO_LABEL: Record<MedioPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  debito: 'Débito',
  credito: 'Crédito',
}

export function ExportarPagosButton({
  query,
  esAdmin = true,
  disabled = false,
}: Props) {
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

    // Conserva los filtros y el orden elegidos al iniciar la exportación.
    const consulta: PagosQuery = {
      ...query,
      alumnoId: esAdmin ? query.alumnoId : '',
      page: 1,
      limit: 100,
    }

    try {
      const pagos: Pago[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getPagos(
          { ...consulta, page },
          controller.signal,
        )

        if (controller.signal.aborted) return

        pagos.push(...response.data)
        totalPages = response.meta.totalPages
        page++
      } while (page <= totalPages)

      if (pagos.length === 0) {
        setMensaje('No hay pagos para exportar con esos filtros.')
        return
      }

      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])

      if (controller.signal.aborted) return

      const fecha = new Date()
      const montoTotal = pagos.reduce((suma, pago) => suma + pago.monto, 0)
      const documento = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      documento.setProperties({
        title: 'FitCore - Reporte de pagos',
        author: 'FitCore',
      })

      documento.setFont('helvetica', 'bold')
      documento.setFontSize(20)
      documento.setTextColor(230, 18, 70)
      documento.text('FitCore', 14, 18)

      documento.setFontSize(14)
      documento.setTextColor(30, 41, 59)
      documento.text(esAdmin ? 'Reporte de pagos' : 'Mis pagos', 14, 27)

      documento.setFont('helvetica', 'normal')
      documento.setFontSize(9)
      documento.text(
        `Generado: ${fecha.toLocaleString('es-AR')} | Pagos: ${pagos.length} | Total: ${formatMoney(montoTotal)}`,
        14,
        35,
      )

      const filtros = [
        esAdmin && consulta.alumnoId ? `Alumno ID: ${consulta.alumnoId}` : '',
        consulta.fecha ? `Fecha: ${formatDate(consulta.fecha)}` : '',
        consulta.medioPago
          ? `Medio de pago: ${MEDIO_PAGO_LABEL[consulta.medioPago]}`
          : '',
      ].filter(Boolean)

      const lineasFiltros = documento.splitTextToSize(
        filtros.length > 0
          ? `Filtros: ${filtros.join(' | ')}`
          : 'Filtros: todos los pagos',
        269,
      ) as string[]

      documento.text(lineasFiltros, 14, 42)

      const posicionOrden = 42 + lineasFiltros.length * 4.5
      documento.text(
        `Orden: fecha de pago ${consulta.order === 'asc' ? 'ascendente' : 'descendente'}`,
        14,
        posicionOrden,
      )

      const head = esAdmin
        ? [
            [
              'ID',
              'Alumno',
              'Período',
              'Fecha de pago',
              'Monto',
              'Medio de pago',
              'Registrado por',
            ],
          ]
        : [['ID', 'Período', 'Fecha de pago', 'Monto', 'Medio de pago']]

      const body = pagos.map((pago) =>
        esAdmin
          ? [
              pago.id,
              `${pago.cuota.alumno.apellido}, ${pago.cuota.alumno.nombre}`,
              formatPeriodo(pago.cuota.periodo),
              formatDate(pago.fechaPago),
              formatMoney(pago.monto),
              MEDIO_PAGO_LABEL[pago.medioPago],
              pago.registradoPor.nombre,
            ]
          : [
              pago.id,
              formatPeriodo(pago.cuota.periodo),
              formatDate(pago.fechaPago),
              formatMoney(pago.monto),
              MEDIO_PAGO_LABEL[pago.medioPago],
            ],
      )

      autoTable(documento, {
        startY: posicionOrden + 5,
        margin: { top: 15, right: 14, bottom: 17, left: 14 },
        head,
        body,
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

      documento.save(`FitCore-pagos-${fechaArchivo}.pdf`)
      setMensaje(
        `PDF generado con ${pagos.length} ${pagos.length === 1 ? 'pago' : 'pagos'}.`,
      )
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
    <div className="pagos-export" aria-live="polite">
      <Button
        variant="secondary"
        type="button"
        disabled={disabled || exportando}
        aria-busy={exportando}
        onClick={() => void exportar()}
      >
        {exportando ? 'Generando PDF…' : 'Exportar PDF'}
      </Button>

      {mensaje && <p role="status">{mensaje}</p>}
    </div>
  )
}
