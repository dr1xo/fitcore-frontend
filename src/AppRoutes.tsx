import { Route, Routes } from 'react-router-dom'
import { GuestOnly } from './components/GuestOnly'
import { Layout } from './components/layout/Layout'
import { ProfileGuard } from './components/ProfileGuard'
import { RequireSession } from './components/RequireSession'
import { APP_ROUTES } from './config/routes'
import { AlumnoDetallePage } from './pages/AlumnoDetallePage'
import { AlumnosPage } from './pages/AlumnosPage'
import { ClaseDetallePage } from './pages/ClaseDetallePage'
import { ClaseNuevaPage } from './pages/ClaseNuevaPage'
import { ClasesDisponiblesPage } from './pages/ClasesDisponiblesPage'
import { ClasesPage } from './pages/ClasesPage'
import { CuotaNuevaPage } from './pages/CuotaNuevaPage'
import { CuotaDetallePage } from './pages/CuotaDetallePage'
import { CuotasPage } from './pages/CuotasPage'
import { HomePage } from './pages/HomePage'
import { HorarioDetallePage } from './pages/HorarioDetallePage'
import { HorariosPage } from './pages/HorariosPage'
import { HorarioNuevoPage } from './pages/HorarioNuevoPage'
import { InscripcionDetallePage } from './pages/InscripcionDetallePage'
import { InscripcionesPage } from './pages/InscripcionesPage'
import { InscripcionNuevaPage } from './pages/InscripcionNuevaPage'
import { LoginPage } from './pages/LoginPage'
import { MisClasesPage } from './pages/MisClasesPage'
import { MisInscripcionesPage } from './pages/MisInscripcionesPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PerfilPage } from './pages/PerfilPage'
import { ProfesorDetallePage } from './pages/ProfesorDetallePage'
import { ProfesorNuevoPage } from './pages/ProfesorNuevoPage'
import { ProfesoresPage } from './pages/ProfesoresPage'
import { RecuperarPasswordPage } from './pages/RecuperarPasswordPage'
import { RegisterPage } from './pages/RegisterPage'
import { SectionPage } from './pages/SectionPage'
import { UsuarioDetallePage } from './pages/UsuarioDetallePage'
import { UsuarioNuevoPage } from './pages/UsuarioNuevoPage'
import { UsuariosPage } from './pages/UsuariosPage'
import { PagosPage } from './pages/PagosPage'
import { PagoDetallePage } from './pages/PagoDetallePage'
import { PagoNuevoPage } from './pages/PagoNuevoPage'
import { MisCuotasPage } from './pages/MisCuotasPage'
import { MisDatosPage } from './pages/MisDatosPage'
import { AlumnoNuevoPage } from './pages/AlumnoNuevoPage'

const CUSTOM_PATHS = [
  '/',
  '/gestion-alumnos',
  '/gestion-cuotas',
  '/profesores',
  '/horarios',
  '/clases',
  '/gestion-clases',
  '/mis-clases',
  '/inscripciones',
  '/usuarios',
  '/mis-reservas',
  '/perfil',
  '/pagos',
  '/mis-cuotas',
  '/mis-datos',
]

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route
          path="/recuperar-contrasena"
          element={<RecuperarPasswordPage />}
        />
      </Route>

      <Route element={<RequireSession />}>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />

          <Route
            path="/gestion-alumnos"
            element={
              <ProfileGuard profiles={['administracion']}>
                <AlumnosPage />
              </ProfileGuard>
            }
          />
          <Route
            path="/gestion-alumnos/nuevo"
            element={
              <ProfileGuard profiles={['administracion']}>
                <AlumnoNuevoPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-alumnos/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <AlumnoDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-cuotas"
            element={
              <ProfileGuard profiles={['administracion']}>
                <CuotasPage />
              </ProfileGuard>
            }
          />
          <Route
            path="/gestion-cuotas/nueva"
            element={
              <ProfileGuard profiles={['administracion']}>
                <CuotaNuevaPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-cuotas/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <CuotaDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/pagos"
            element={
              <ProfileGuard profiles={['alumno', 'administracion']}>
                <PagosPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/pagos/nuevo"
            element={
              <ProfileGuard profiles={['administracion']}>
                <PagoNuevoPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/pagos/:id"
            element={
              <ProfileGuard profiles={['alumno', 'administracion']}>
                <PagoDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/cuotas/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <CuotaDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/profesores"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ProfesoresPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/profesores/nuevo"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ProfesorNuevoPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/profesores/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ProfesorDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/horarios"
            element={
              <ProfileGuard profiles={['administracion']}>
                <HorariosPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/horarios/nuevo"
            element={
              <ProfileGuard profiles={['administracion']}>
                <HorarioNuevoPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/horarios/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <HorarioDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/clases"
            element={
              <ProfileGuard profiles={['alumno']}>
                <ClasesDisponiblesPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/perfil"
            element={
              <ProfileGuard profiles={['alumno', 'profesor', 'administracion']}>
                <PerfilPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/mis-reservas"
            element={
              <ProfileGuard profiles={['alumno']}>
                <MisInscripcionesPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/clases/:id"
            element={
              <ProfileGuard profiles={['alumno']}>
                <ClaseDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/mis-clases"
            element={
              <ProfileGuard profiles={['profesor']}>
                <MisClasesPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-clases"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ClasesPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-clases/nueva"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ClaseNuevaPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/gestion-clases/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <ClaseDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/usuarios"
            element={
              <ProfileGuard profiles={['administracion']}>
                <UsuariosPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/usuarios/nuevo"
            element={
              <ProfileGuard profiles={['administracion']}>
                <UsuarioNuevoPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/usuarios/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <UsuarioDetallePage />
              </ProfileGuard>
            }
          />

          <Route
            path="/inscripciones"
            element={
              <ProfileGuard profiles={['administracion']}>
                <InscripcionesPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/inscripciones/nueva"
            element={
              <ProfileGuard profiles={['administracion']}>
                <InscripcionNuevaPage />
              </ProfileGuard>
            }
          />

          <Route
            path="/inscripciones/:id"
            element={
              <ProfileGuard profiles={['administracion']}>
                <InscripcionDetallePage />
              </ProfileGuard>
            }
          />
          <Route
            path="/mis-cuotas"
            element={
              <ProfileGuard profiles={['alumno']}>
                <MisCuotasPage />
              </ProfileGuard>
            }
          />
          <Route
            path="/mis-datos"
            element={
              <ProfileGuard profiles={['alumno']}>
                <MisDatosPage />
              </ProfileGuard>
            }
          />

          {APP_ROUTES.filter((route) => !CUSTOM_PATHS.includes(route.path)).map(
            (route) => (
              <Route
                key={route.path}
                path={route.path}
                element={
                  <ProfileGuard profiles={route.profiles}>
                    <SectionPage
                      title={route.label}
                      description={route.description}
                    />
                  </ProfileGuard>
                }
              />
            ),
          )}

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
