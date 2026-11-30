import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../hooks/useProfile'
import type {
  DashboardAdmin,
  DashboardAlumno,
  DashboardProfesor,
} from '../models/dashboard'
import { ApiError } from '../services/api'
import { getDashboard } from '../services/dashboard'
import { HomePage } from './HomePage'

vi.mock('../services/dashboard', () => ({
  getDashboard: vi.fn(),
}))

vi.mock('../hooks/useProfile', () => ({
  useProfile: vi.fn(),
}))

const dashboardAdmin: DashboardAdmin = {
  perfil: 'Administración',
  fecha: '2026-11-30',
  diaSemana: 'lunes',
  resumen: {
    alumnosActivos: 27,
    clasesDelDia: 2,
    cuposOcupados: 30,
    cupoTotal: 40,
    cuotasVencidas: 24,
  },
  clasesDeHoy: [
    {
      id: 1,
      nombre: 'Funcional inicial mañana',
      tipo: 'Funcional',
      cupoMaximo: 20,
      cuposOcupados: 10,
      cuposDisponibles: 10,
      profesor: { id: 1, nombre: 'Martín', apellido: 'López' },
      horarios: [
        { id: 1, diaSemana: 'lunes', horaInicio: '08:00', horaFin: '09:00' },
      ],
    },
  ],
}

const dashboardProfesor: DashboardProfesor = {
  perfil: 'Profesor',
  profesorId: 1,
  fecha: '2026-11-30',
  diaSemana: 'lunes',
  resumen: {
    alumnosActivos: 18,
    clasesDelDia: 5,
    cuposOcupados: 54,
    cupoTotal: 100,
  },
  clasesDeHoy: [
    {
      id: 3,
      nombre: 'Funcional inicial tarde',
      tipo: 'Funcional',
      cupoMaximo: 20,
      cuposOcupados: 10,
      cuposDisponibles: 10,
      profesor: { id: 1, nombre: 'Martín', apellido: 'López' },
      horarios: [
        { id: 3, diaSemana: 'lunes', horaInicio: '15:00', horaFin: '16:00' },
      ],
    },
  ],
}

const dashboardAlumno: DashboardAlumno = {
  perfil: 'Alumno',
  alumnoId: 1,
  fecha: '2026-11-30',
  diaSemana: 'lunes',
  resumen: {
    inscripcionesActivas: 4,
    clasesDelDia: 1,
    cuotasVencidas: 2,
    cuotasPendientes: 1,
  },
  clasesDeHoy: [],
}

function renderPage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.mocked(getDashboard).mockReset()
  vi.mocked(useProfile).mockReturnValue({ profile: 'administracion' })
  vi.mocked(getDashboard).mockResolvedValue(dashboardAdmin)
})

describe('HomePage', () => {
  it('muestra un indicador de carga mientras consulta el dashboard', () => {
    vi.mocked(getDashboard).mockImplementation(() => new Promise(() => {}))

    renderPage()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Bienvenido a FitCore' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
  })

  it('muestra estadísticas globales, clases de hoy y accesos rápidos para Administración', async () => {
    renderPage()

    const resumen = await screen.findByLabelText('Resumen de estadísticas')
    expect(within(resumen).getByText('Alumnos activos')).toBeInTheDocument()
    expect(within(resumen).getByText('27')).toBeInTheDocument()
    expect(within(resumen).getByText('Clases de hoy')).toBeInTheDocument()
    expect(within(resumen).getByText('2')).toBeInTheDocument()
    expect(within(resumen).getByText('Cupos ocupados')).toBeInTheDocument()
    expect(within(resumen).getByText('30 / 40')).toBeInTheDocument()
    expect(within(resumen).getByText('Cuotas vencidas')).toBeInTheDocument()
    expect(within(resumen).getByText('24')).toBeInTheDocument()

    expect(screen.getByText('Funcional inicial mañana')).toBeInTheDocument()
    expect(screen.getByText('08:00 - 09:00')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Usuarios/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Cuotas/ }),
    ).toBeInTheDocument()
  })

  it('cambia las estadísticas y accesos rápidos para el perfil Profesor', async () => {
    vi.mocked(useProfile).mockReturnValue({ profile: 'profesor' })
    vi.mocked(getDashboard).mockResolvedValue(dashboardProfesor)

    renderPage()

    const resumen = await screen.findByLabelText('Resumen de estadísticas')
    expect(
      within(resumen).getByText('Alumnos en tus clases'),
    ).toBeInTheDocument()
    expect(within(resumen).getByText('18')).toBeInTheDocument()
    expect(within(resumen).getByText('Tus clases de hoy')).toBeInTheDocument()
    expect(within(resumen).getByText('5')).toBeInTheDocument()
    expect(within(resumen).getByText('54 / 100')).toBeInTheDocument()
    expect(
      within(resumen).queryByText('Cuotas vencidas'),
    ).not.toBeInTheDocument()

    expect(screen.getByText('Funcional inicial tarde')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Mis clases/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Usuarios/ }),
    ).not.toBeInTheDocument()
  })

  it('cambia las estadísticas, mensaje vacío de clases y accesos rápidos para el perfil Alumno', async () => {
    vi.mocked(useProfile).mockReturnValue({ profile: 'alumno' })
    vi.mocked(getDashboard).mockResolvedValue(dashboardAlumno)

    renderPage()

    const resumen = await screen.findByLabelText('Resumen de estadísticas')
    expect(
      within(resumen).getByText('Inscripciones activas'),
    ).toBeInTheDocument()
    expect(within(resumen).getByText('4')).toBeInTheDocument()
    expect(within(resumen).getByText('Tus clases de hoy')).toBeInTheDocument()
    expect(within(resumen).getByText('Cuotas vencidas')).toBeInTheDocument()
    expect(within(resumen).getByText('2')).toBeInTheDocument()
    expect(within(resumen).getByText('Cuotas pendientes')).toBeInTheDocument()

    expect(
      screen.getByText('No tenés clases programadas para hoy.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Mis reservas/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Profesores/ }),
    ).not.toBeInTheDocument()
  })

  it('muestra el error del servidor pero mantiene los accesos rápidos disponibles', async () => {
    vi.mocked(getDashboard).mockRejectedValue(
      new ApiError('La sesión es inválida o venció', 401),
    )

    renderPage()

    expect(
      await screen.findByText('La sesión es inválida o venció'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Usuarios/ }),
    ).toBeInTheDocument()
  })
})