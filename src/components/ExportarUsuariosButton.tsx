import { useEffect, useRef, useState } from 'react'
import type { Usuario } from '../models/usuario'
import { ApiError } from '../services/api'
import { getUsuarios, type UsuariosQuery } from '../services/usuarios'
import { Button } from './ui'

interface Props {
  query: UsuariosQuery
  disabled?: boolean
}

// Reporte PDF de usuarios con los filtros del listado (mismo formato que los otros reportes).
export function ExportarUsuariosButton({ query, disabled = false }: Props) {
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
      const usuarios: Usuario[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getUsuarios(
          { ...consulta, page },
          controller.signal,
        )

        if (controller.signal.aborted) return

        usuarios.push(...response.data)
        totalPages = response.meta.totalPages
        page++
      } while (page <= totalPages)

      if (usuarios.length === 0) {
        setMensaje('No hay usuarios para exportar con esos filtros.')
        return
      }

      const [{ jsPDF }, { autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])

      if (controller.signal.aborted) return

      const fecha = new Date()
      const activos = usuarios.filter((usuario) => usuario.activo).length
      const documento = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      documento.setProperties({
        title: 'FitCore - Reporte de usuarios',
        author: 'FitCore',
      })

      documento.setFont('helvetica', 'bold')
      documento.setFontSize(20)
      documento.setTextColor(230, 18, 70)
      documento.text('FitCore', 14, 18)

      documento.setFontSize(14)
      documento.setTextColor(30, 41, 59)
      documento.text('Reporte de usuarios', 14, 27)

      documento.setFont('helvetica', 'normal')
      documento.setFontSize(9)
      documento.text(
        `Generado: ${fecha.toLocaleString('es-AR')} | Usuarios: ${usuarios.length} | Activos: ${activos}`,
        14,
        35,
      )

      const filtros = [
        consulta.search ? `Búsqueda: ${consulta.search}` : '',
        consulta.perfil ? `Perfil: ${consulta.perfil}` : '',
      ].filter(Boolean)

      const lineasFiltros = documento.splitTextToSize(
        filtros.length > 0
          ? `Filtros: ${filtros.join(' | ')}`
          : 'Filtros: todos los usuarios',
        269,
      ) as string[]

      documento.text(lineasFiltros, 14, 42)

      const inicioTabla = 42 + lineasFiltros.length * 4.5 + 3

      autoTable(documento, {
        startY: inicioTabla,
        margin: { top: 15, right: 14, bottom: 17, left: 14 },
        head: [['ID', 'Nombre', 'Email', 'Perfil', 'Estado']],
        body: usuarios.map((usuario) => [
          usuario.id,
          usuario.nombre,
          usuario.email,
          usuario.perfil,
          usuario.activo ? 'Activo' : 'Inactivo',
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

      documento.save(`FitCore-usuarios-${fechaArchivo}.pdf`)
      setMensaje(`PDF generado con ${usuarios.length} usuarios.`)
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
    <div className="usuarios-export">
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
