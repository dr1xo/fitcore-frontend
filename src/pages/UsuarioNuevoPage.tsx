import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, Button, FormField, SelectField } from '../components/ui'
import { useForm } from '../hooks/useForm'
import type { PerfilUsuario, Usuario } from '../models/usuario'
import { crearUsuario } from '../services/usuarios'
import { email, minLength, required } from '../utils/validators'
import './UsuarioNuevoPage.css'

const PERFILES = [
  { value: 'Alumno', label: 'Alumno' },
  { value: 'Profesor', label: 'Profesor' },
  { value: 'Administración', label: 'Administración' },
]

// Alta de usuario (solo Administración): llama a POST /usuarios.
export function UsuarioNuevoPage() {
  const navigate = useNavigate()
  const [creado, setCreado] = useState<Usuario | null>(null)

  const form = useForm({
    initialValues: { nombre: '', email: '', password: '', perfil: '' },
    rules: {
      nombre: [required('Ingresá el nombre')],
      email: [required('Ingresá el email'), email()],
      password: [
        required('Ingresá una contraseña'),
        minLength(8, 'La contraseña debe tener al menos 8 caracteres'),
      ],
      perfil: [required('Elegí un perfil')],
    },
    onSubmit: async (values) => {
      setCreado(
        await crearUsuario({
          nombre: values.nombre.trim(),
          email: values.email.trim(),
          password: values.password,
          perfil: values.perfil as PerfilUsuario,
        }),
      )
    },
  })

  function crearOtro() {
    setCreado(null)
    form.reset()
  }

  if (creado) {
    return (
      <section>
        <Link to="/usuarios" className="back-link">
          ← Volver al listado
        </Link>

        <h1 className="page-title">Usuario creado</h1>

        <div className="usuario-form">
          <Alert type="success">
            {`Se creó el usuario ${creado.nombre} (${creado.perfil}).`}
          </Alert>

          <div className="usuario-form__actions">
            <Button onClick={() => navigate(`/usuarios/${creado.id}`)}>
              Ver usuario
            </Button>
            <Button variant="secondary" onClick={crearOtro}>
              Nuevo usuario
            </Button>
            <Button variant="secondary" onClick={() => navigate('/usuarios')}>
              Volver al listado
            </Button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section>
      <Link to="/usuarios" className="back-link">
        ← Volver al listado
      </Link>

      <h1 className="page-title">Nuevo usuario</h1>
      <p className="page-subtitle">
        Completá los datos. El usuario queda activo y puede iniciar sesión con
        esta contraseña.
      </p>

      <form
        className="form usuario-form"
        onSubmit={form.handleSubmit}
        noValidate
      >
        <FormField
          label="Nombre"
          autoComplete="off"
          required
          {...form.getFieldProps('nombre')}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="off"
          required
          {...form.getFieldProps('email')}
        />
        <FormField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          required
          {...form.getFieldProps('password')}
        />
        <SelectField
          label="Perfil"
          options={PERFILES}
          placeholder="Elegí un perfil"
          required
          {...form.getFieldProps('perfil')}
        />

        {form.status === 'error' && <Alert type="error">{form.message}</Alert>}

        <div className="usuario-form__actions">
          <Button type="submit" loading={form.submitting}>
            Crear usuario
          </Button>
          <Button
            variant="secondary"
            disabled={form.submitting}
            onClick={() => navigate('/usuarios')}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </section>
  )
}
