import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, FormField } from '../components/ui'
import { useForm } from '../hooks/useForm'
import { solicitarRecuperacion } from '../services/auth'
import { email, required } from '../utils/validators'
import './AuthPage.css'

// Pantalla pública para pedir el reseteo de la contraseña (POST /auth/forgot-password).
export function RecuperarPasswordPage() {
  const [confirmacion, setConfirmacion] = useState<string | null>(null)

  const form = useForm({
    initialValues: { email: '' },
    rules: {
      email: [required('Ingresá tu email'), email()],
    },
    onSubmit: async (values) => {
      setConfirmacion(await solicitarRecuperacion(values.email.trim()))
    },
  })

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="auth-card__brand">
          Fit<span>Core</span>
        </p>
        <h1 className="page-title">Recuperar contraseña</h1>

        {confirmacion ? (
          // El back responde lo mismo exista o no el email, para no revelar cuáles están registrados.
          <Alert type="success">{confirmacion}</Alert>
        ) : (
          <>
            <p className="page-subtitle">
              Ingresá el email de tu cuenta y te enviamos las instrucciones.
            </p>

            <form className="form" onSubmit={form.handleSubmit} noValidate>
              <FormField
                label="Email"
                type="email"
                autoComplete="email"
                required
                {...form.getFieldProps('email')}
              />
              {form.status === 'error' && (
                <Alert type="error">{form.message}</Alert>
              )}
              <div className="form-actions">
                <Button type="submit" loading={form.submitting}>
                  Enviar instrucciones
                </Button>
              </div>
            </form>
          </>
        )}

        <p className="auth-card__footer">
          <Link to="/login">Volver a iniciar sesión</Link>
        </p>
      </section>
    </main>
  )
}
