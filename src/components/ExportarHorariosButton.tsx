import { useEffect, useRef, useState } from 'react'
import { getHorarios, type HorariosQuery } from '../services/horarios'
import { ApiError } from '../services/api'
import type { Horario } from '../models/horario'
import type { Clase } from '../models/clase'

interface Props {
  query: HorariosQuery
  clases: Clase[]
  disabled?: boolean
}

const DIAS = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sabado: 'Sábado',
  domingo: 'Domingo',
}

export function ExportarHorariosButton({
  query,
  clases,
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

    const consulta = {
      ...query,
      page: 1,
      limit: 50,
    }

    try {
      const horarios: Horario[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getHorarios(
          { ...consulta, page },
          controller.signal,
        )

        if (controller.signal.aborted) return

        horarios.push(...response.data)
        totalPages = response.meta.totalPages
        page++
      } while (page <= totalPages)

      if (horarios.length === 0) {
        setMensaje('No hay horarios para exportar con esos filtros.')
        return
      }

      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])

      if (controller.signal.aborted) return

      const clasesPorId = new Map(clases.map((clase) => [clase.id, clase]))

      const profesoresPorId = new Map(
        clases.map((clase) => [clase.profesor.id, clase.profesor]),
      )

      const fecha = new Date()

      const documento = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      documento.setProperties({
        title: 'FitCore - Reporte de horarios',
        author: 'FitCore',
      })

      documento.setFont('helvetica', 'bold')
      documento.setFontSize(20)
      documento.setTextColor(230, 18, 70)
      documento.text('FitCore', 14, 18)

      documento.setFontSize(14)
      documento.setTextColor(30, 41, 59)
      documento.text('Reporte de horarios', 14, 27)

      documento.setFont('helvetica', 'normal')
      documento.setFontSize(9)

      documento.text(
        `Generado: ${fecha.toLocaleString('es-AR')} | Horarios: ${horarios.length}`,
        14,
        35,
      )

      const claseFiltrada = clasesPorId.get(Number(consulta.claseId))

      const profesorFiltrado = profesoresPorId.get(Number(consulta.profesorId))

      const filtros = [
        consulta.claseId
          ? `Clase: ${claseFiltrada?.nombre ?? consulta.claseId}`
          : '',
        consulta.diaSemana ? `Día: ${DIAS[consulta.diaSemana]}` : '',
        consulta.profesorId
          ? `Profesor: ${
              profesorFiltrado
                ? `${profesorFiltrado.nombre} ${profesorFiltrado.apellido}`
                : consulta.profesorId
            }`
          : '',
      ].filter(Boolean)

      const lineasFiltros = documento.splitTextToSize(
        filtros.length > 0
          ? `Filtros: ${filtros.join(' | ')}`
          : 'Filtros: todos los horarios',
        269,
      ) as string[]

      documento.text(lineasFiltros, 14, 42)

      autoTable(documento, {
        startY: 42 + lineasFiltros.length * 4.5 + 5,
        margin: {
          top: 15,
          right: 14,
          bottom: 17,
          left: 14,
        },
        head: [['Clase', 'Profesor', 'Día', 'Hora de inicio', 'Hora de fin']],
        body: horarios.map((horario) => {
          const clase = clasesPorId.get(horario.claseId)

          return [
            clase?.nombre ?? 'Clase no disponible',
            clase ? `${clase.profesor.nombre} ${clase.profesor.apellido}` : '—',
            DIAS[horario.diaSemana] ?? horario.diaSemana,
            horario.horaInicio,
            horario.horaFin,
          ]
        }),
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

      documento.save(`FitCore-horarios-${fechaArchivo}.pdf`)

      setMensaje(`PDF generado con ${horarios.length} horarios.`)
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
        className="btn btn--secondary"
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
