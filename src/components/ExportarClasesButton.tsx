import { useEffect, useRef, useState } from 'react'
import { getClases, type ClasesQuery } from '../services/clases'
import { ApiError } from '../services/api'
import type { Clase } from '../models/clase'

interface Props {
  query: ClasesQuery
  disabled?: boolean
}

export function ExportarClasesButton({
  query,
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

    // Conserva los filtros y el orden elegidos al iniciar la descarga.
    const consulta = { ...query, page: 1, limit: 100 }

    try {
      const clases: Clase[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getClases(
          { ...consulta, page },
          controller.signal,
        )

        if (controller.signal.aborted) return

        clases.push(...response.data)
        totalPages = response.meta.totalPages
        page++
      } while (page <= totalPages)

      if (clases.length === 0) {
        setMensaje('No hay clases para exportar con esos filtros.')
        return
      }

      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])

      if (controller.signal.aborted) return

      const fecha = new Date()
      const documento = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      documento.setProperties({
        title: 'FitCore - Reporte de clases',
        author: 'FitCore',
      })

      documento.setFont('helvetica', 'bold')
      documento.setFontSize(20)
      documento.setTextColor(230, 18, 70)
      documento.text('FitCore', 14, 18)

      documento.setFontSize(14)
      documento.setTextColor(30, 41, 59)
      documento.text('Reporte de clases', 14, 27)

      documento.setFont('helvetica', 'normal')
      documento.setFontSize(9)
      documento.text(
        `Generado: ${fecha.toLocaleString('es-AR')} | Clases: ${clases.length}`,
        14,
        35,
      )

      const filtros = [
        consulta.search?.trim()
          ? `Nombre: ${consulta.search.trim()}`
          : '',
        consulta.tipo?.trim()
          ? `Tipo: ${consulta.tipo.trim()}`
          : '',
        consulta.profesorId !== undefined
          ? `Profesor ID: ${consulta.profesorId}`
          : '',
        consulta.diaSemana ? `Día: ${consulta.diaSemana}` : '',
        consulta.conCupo !== undefined
          ? `Disponibilidad: ${consulta.conCupo ? 'Con cupo' : 'Sin cupo'}`
          : '',
      ].filter(Boolean)

      const lineasFiltros = documento.splitTextToSize(
        filtros.length > 0
          ? `Filtros: ${filtros.join(' | ')}`
          : 'Filtros: todas las clases',
        269,
      ) as string[]

      documento.text(lineasFiltros, 14, 42)

      const etiquetasOrden: Record<
        NonNullable<ClasesQuery['sortBy']>,
        string
      > = {
        id: 'ID',
        nombre: 'Nombre',
        tipo: 'Tipo',
        cupoMaximo: 'Cupo máximo',
        cuposDisponibles: 'Cupos disponibles',
      }

      const posicionOrden = 42 + lineasFiltros.length * 4.5

      documento.text(
        `Orden: ${etiquetasOrden[consulta.sortBy ?? 'nombre']} ${
          consulta.order === 'desc' ? 'descendente' : 'ascendente'
        }`,
        14,
        posicionOrden,
      )

      autoTable(documento, {
        startY: posicionOrden + 5,
        margin: { top: 15, right: 14, bottom: 17, left: 14 },
        head: [
          [
            'ID',
            'Nombre',
            'Tipo',
            'Profesor',
            'Cupo máximo',
            'Ocupados',
            'Disponibles',
          ],
        ],
        body: clases.map((clase) => [
          clase.id,
          clase.nombre,
          clase.tipo,
          `${clase.profesor.apellido}, ${clase.profesor.nombre}`,
          clase.cupoMaximo,
          clase.cuposOcupados,
          clase.cuposDisponibles,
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

      documento.save(`FitCore-clases-${fechaArchivo}.pdf`)
      setMensaje(`PDF generado con ${clases.length} clases.`)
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
    <div>
      <button
        type="button"
        className="clases-action"
        disabled={disabled || exportando}
        aria-busy={exportando}
        onClick={() => void exportar()}
      >
        {exportando ? 'Generando PDF…' : 'Exportar PDF'}
      </button>

      <p role="status" aria-live="polite">
        {mensaje}
      </p>
    </div>
  )
}