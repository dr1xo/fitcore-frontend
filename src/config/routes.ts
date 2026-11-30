import type { Profile } from '../types/profile'

export interface AppRoute {
  path: string
  label: string
  description: string
  profiles: Profile[]
}

const ALL: Profile[] = ['alumno', 'profesor', 'administracion']

// Fuente única de las secciones: de acá salen las rutas y el menú de cada perfil.
export const APP_ROUTES: AppRoute[] = [
  { path: '/', label: 'Inicio', description: 'Resumen general', profiles: ALL },
  {
    path: '/clases',
    label: 'Clases',
    description: 'Mirá los horarios y anotate a una clase',
    profiles: ['alumno'],
  },
  {
    path: '/mis-reservas',
    label: 'Mis reservas',
    description: 'Clases a las que ya estás anotado',
    profiles: ['alumno'],
  },
  {
    path: '/mis-datos',
    label: 'Mis datos',
    description: 'Tus datos personales',
    profiles: ['alumno'],
  },
  {
    path: '/mis-cuotas',
    label: 'Mis cuotas',
    description: 'Estado de tus cuotas y tu historial de pagos',
    profiles: ['alumno'],
  },
  {
    path: '/perfil',
    label: 'Mi perfil',
    description: 'Tus datos personales',
    profiles: ['profesor'],
  },
  {
    path: '/mis-clases',
    label: 'Mis clases',
    description: 'Clases que tenés a cargo',
    profiles: ['profesor'],
  },
  {
    path: '/alumnos',
    label: 'Alumnos inscriptos',
    description: 'Quién se anotó a cada clase',
    profiles: ['profesor'],
  },
  {
    path: '/usuarios',
    label: 'Usuarios',
    description: 'Alta, baja y modificación de usuarios',
    profiles: ['administracion'],
  },
  {
    path: '/gestion-alumnos',
    label: 'Alumnos',
    description: 'Listado, búsqueda y detalle de alumnos',
    profiles: ['administracion'],
  },
  {
    path: '/gestion-cuotas',
    label: 'Cuotas',
    description: 'Listado, búsqueda y detalle de cuotas',
    profiles: ['administracion'],
  },
  {
    path: '/pagos',
    label: 'Pagos',
    description: 'Historial de pagos ordenados por fecha',
    profiles: ['alumno', 'administracion'],
  },
  {
    path: '/inscripciones',
    label: 'Inscripciones',
    description: 'Listado, búsqueda y detalle de inscripciones',
    profiles: ['administracion'],
  },
  {
    path: '/gestion-clases',
    label: 'Gestión de clases',
    description: 'Horarios, cupos y disciplinas',
    profiles: ['administracion'],
  },
  {
    path: '/profesores',
    label: 'Profesores',
    description: 'Listado y asignación de profesores',
    profiles: ['administracion'],
  },
  {
    path: '/horarios',
    label: 'Horarios',
    description: 'Listado y gestión de horarios',
    profiles: ['administracion'],
  },
  {
    path: '/reportes',
    label: 'Reportes',
    description: 'Asistencia y ocupación de clases',
    profiles: ['administracion'],
  },
]

export function getMenuFor(profile: Profile): AppRoute[] {
  return APP_ROUTES.filter((route) => route.profiles.includes(profile))
}

// Página a la que se llega después de iniciar sesión, según el perfil.
const HOME_BY_PROFILE: Record<Profile, string> = {
  alumno: '/clases',
  profesor: '/mis-clases',
  administracion: '/',
}

export function getHomeFor(profile: Profile): string {
  return HOME_BY_PROFILE[profile]
}
