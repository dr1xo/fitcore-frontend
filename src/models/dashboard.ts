import type { ClaseProfesor } from './clase'
import type { DiaSemana } from './horario'

export interface DashboardHorario {
  id: number
  diaSemana: DiaSemana
  horaInicio: string
  horaFin: string
}

export interface DashboardClaseDelDia {
  id: number
  nombre: string
  tipo: string
  cupoMaximo: number
  cuposOcupados: number
  cuposDisponibles: number
  profesor: ClaseProfesor
  horarios: DashboardHorario[]
}

export interface DashboardAdmin {
  perfil: 'Administración'
  fecha: string
  diaSemana: DiaSemana
  resumen: {
    alumnosActivos: number
    clasesDelDia: number
    cuposOcupados: number
    cupoTotal: number
    cuotasVencidas: number
  }
  clasesDeHoy: DashboardClaseDelDia[]
}

export interface DashboardProfesor {
  perfil: 'Profesor'
  profesorId: number | null
  fecha: string
  diaSemana: DiaSemana
  resumen: {
    alumnosActivos: number
    clasesDelDia: number
    cuposOcupados: number
    cupoTotal: number
  }
  clasesDeHoy: DashboardClaseDelDia[]
}

export interface DashboardAlumno {
  perfil: 'Alumno'
  alumnoId: number | null
  fecha: string
  diaSemana: DiaSemana
  resumen: {
    inscripcionesActivas: number
    clasesDelDia: number
    cuotasVencidas: number
    cuotasPendientes: number
  }
  clasesDeHoy: DashboardClaseDelDia[]
}

export type DashboardData =
  | DashboardAdmin
  | DashboardProfesor
  | DashboardAlumno