import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Spinner } from '../components/ui'
import { getMenuFor } from '../config/routes'
import { useProfile } from '../hooks/useProfile'
import type { DashboardData } from '../models/dashboard'
import type { DiaSemana } from '../models/horario'
import { ApiError } from '../services/api'
import { getDashboard } from '../services/dashboard'
import { PROFILES, type Profile } from '../types/profile'
import { formatDate } from '../utils/format'
import './HomePage.css'

interface StatItem {
  label: string
  value: string
  detail?: string
  alert?: boolean
}

type Result =
  | { profile: Profile; data: DashboardData }
  | { profile: Profile; error: string }

const DIA_LABEL: Record<DiaSemana, string> = {
  lunes: 'Lunes',
  martes: 'Martes',
  miercoles: 'Miércoles',
  jueves: 'Jueves',
  viernes: 'Viernes',
  sabado: 'Sábado',
  domingo: 'Domingo',
}

function ocupacionTexto(ocupados: number, total: number): string {
  if (total === 0) return 'Sin cupos configurados'
  const porcentaje = Math.round((ocupados / total) * 100)
  return `${porcentaje}% de ocupación`
}

function buildStats(dashboard: DashboardData): StatItem[] {
  if (dashboard.perfil === 'Administración') {
    const { resumen } = dashboard
    return [
      {
        label: 'Alumnos activos',
        value: String(resumen.alumnosActivos),
      },
      {
        label: 'Clases de hoy',
        value: String(resumen.clasesDelDia),
        detail: DIA_LABEL[dashboard.diaSemana],
      },
      {
        label: 'Cupos ocupados',
        value: `${resumen.cuposOcupados} / ${resumen.cupoTotal}`,
        detail: ocupacionTexto(resumen.cuposOcupados, resumen.cupoTotal),
      },
      {
        label: 'Cuotas vencidas',
        value: String(resumen.cuotasVencidas),
        alert: resumen.cuotasVencidas > 0,
      },
    ]
  }

  if (dashboard.perfil === 'Profesor') {
    const { resumen } = dashboard
    return [
      {
        label: 'Alumnos en tus clases',
        value: String(resumen.alumnosActivos),
      },
      {
        label: 'Tus clases de hoy',
        value: String(resumen.clasesDelDia),
        detail: DIA_LABEL[dashboard.diaSemana],
      },
      {
        label: 'Cupos ocupados',
        value: `${resumen.cuposOcupados} / ${resumen.cupoTotal}`,
        detail: ocupacionTexto(resumen.cuposOcupados, resumen.cupoTotal),
      },
    ]
  }

  const { resumen } = dashboard
  return [
    {
      label: 'Inscripciones activas',
      value: String(resumen.inscripcionesActivas),
    },
    {
      label: 'Tus clases de hoy',
      value: String(resumen.clasesDelDia),
      detail: DIA_LABEL[dashboard.diaSemana],
    },
    {
      label: 'Cuotas vencidas',
      value: String(resumen.cuotasVencidas),
      alert: resumen.cuotasVencidas > 0,
    },
    {
      label: 'Cuotas pendientes',
      value: String(resumen.cuotasPendientes),
    },
  ]
}

export function HomePage() {
  const { profile } = useProfile()
  const profileLabel = PROFILES.find((item) => item.value === profile)?.label
  const sections = getMenuFor(profile).filter((item) => item.path !== '/')
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getDashboard(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setResult({ profile, data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResult({
          profile,
          error:
            error instanceof ApiError
              ? error.message
              : 'No se pudo cargar el dashboard.',
        })
      })

    return () => controller.abort()
  }, [profile])

  const loading = result === null || result.profile !== profile
  const dashboard =
    !loading && result && 'data' in result ? result.data : null
  const error = !loading && result && 'error' in result ? result.error : null
  const stats = dashboard ? buildStats(dashboard) : []

  return (
    <section>
      <h1 className="page-title">Bienvenido a FitCore</h1>
      <p className="page-subtitle">
        Estás navegando como <strong>{profileLabel}</strong>.
      </p>

      <div className="home-section">
        <h2 className="home-section__title">Resumen</h2>

        {loading && <Spinner label="Cargando estadísticas..." />}
        {error && <Alert type="error">{error}</Alert>}

        {dashboard && (
          <>
            <p className="home-section__meta">
              {DIA_LABEL[dashboard.diaSemana]} {formatDate(dashboard.fecha)}
            </p>

            <div
              className="dashboard-stats"
              aria-label="Resumen de estadísticas"
            >
              {stats.map((stat) => (
                <article
                  key={stat.label}
                  className={
                    stat.alert ? 'stat-card stat-card--alert' : 'stat-card'
                  }
                >
                  <span className="stat-card__label">{stat.label}</span>
                  <strong className="stat-card__value">{stat.value}</strong>
                  {stat.detail && (
                    <span className="stat-card__detail">{stat.detail}</span>
                  )}
                </article>
              ))}
            </div>

            <div className="home-section">
              <h2 className="home-section__title">
                {dashboard.perfil === 'Administración'
                  ? 'Clases de hoy'
                  : 'Tus clases de hoy'}
              </h2>

              {dashboard.clasesDeHoy.length === 0 ? (
                <p className="home-empty">
                  {dashboard.perfil === 'Administración'
                    ? 'No hay clases programadas para hoy.'
                    : 'No tenés clases programadas para hoy.'}
                </p>
              ) : (
                <div className="data-table">
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Clase</th>
                          <th scope="col">Tipo</th>
                          <th scope="col">Horario</th>
                          <th scope="col">Profesor</th>
                          <th scope="col">Cupos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.clasesDeHoy.map((clase) => (
                          <tr key={clase.id}>
                            <td>{clase.nombre}</td>
                            <td>{clase.tipo}</td>
                            <td>
                              {clase.horarios
                                .map((h) => `${h.horaInicio} - ${h.horaFin}`)
                                .join(', ')}
                            </td>
                            <td>
                              {clase.profesor.apellido}, {clase.profesor.nombre}
                            </td>
                            <td>
                              {clase.cuposOcupados} / {clase.cupoMaximo}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="home-section">
        <h2 className="home-section__title">Accesos rápidos</h2>
        <div className="card-grid">
          {sections.map((item) => (
            <Link key={item.path} to={item.path} className="card">
              <h2>{item.label}</h2>
              <p>{item.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
