import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import FormField from '../components/ui/FormField.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import useAuth from '../hooks/useAuth.js'
import useServiceSelection from '../hooks/useServiceSelection.js'
import { validateLogin } from '../domain/authValidation.js'
import { pathAfterLogin } from '../domain/authRedirect.js'

// /login — одна форма для клієнтів і майстрів. Роль визначає сервіс автентифікації.
// Л 6.1: одне поле «Електронна пошта або телефон».
// Після успіху user з'являється в AuthProvider, і сторінка сама переходить далі.
export default function LoginPage() {
  const { user, login, sessionExpired } = useAuth()
  const { selectedCount } = useServiceSelection()
  const location = useLocation()
  const from = location.state?.from
  const registeredEmail = location.state?.registeredEmail
  const [values, setValues] = useState({ login: registeredEmail ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (user) {
    return <Navigate to={pathAfterLogin(user, from, selectedCount > 0)} replace />
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((previous) => ({ ...previous, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setFormError('')
    const result = validateLogin(values)
    setErrors(result.errors)
    if (!result.ok) return

    setIsSubmitting(true)
    try {
      // Сервіс сам розбирає «пошта або телефон», тому передаємо введені значення
      await login({ login: values.login, password: values.password })
    } catch (error) {
      setErrors(error.errors ?? {})
      setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <PageHeading title="Вхід" />
        <p className="page-lead">Клієнти й майстри входять через одну форму — за поштою або телефоном.</p>
        {registeredEmail && (
          <p role="status" className="success-notice">Акаунт створено. Тепер можна увійти</p>
        )}
        {sessionExpired && (
          <p role="status" className="draft-notice">Сесія завершилася. Увійдіть знову — введені дані збережено.</p>
        )}
        {from && !registeredEmail && !sessionExpired && <p className="draft-notice">Увійдіть, щоб продовжити.</p>}
        {formError && <p role="alert" className="form-alert">{formError}</p>}

        <form noValidate onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <fieldset className="form-fieldset" disabled={isSubmitting}>
            <legend className="visually-hidden">Дані для входу</legend>
            <FormField
              id="login-identifier"
              label="Електронна пошта або телефон"
              hint="Наприклад, name@example.com або +380 67 123 45 67."
              error={errors.login}
            >
              <input
                id="login-identifier"
                name="login"
                type="text"
                autoComplete="username"
                value={values.login}
                onChange={handleChange}
                aria-invalid={Boolean(errors.login)}
                aria-describedby={errors.login ? 'login-identifier-error login-identifier-hint' : 'login-identifier-hint'}
              />
            </FormField>
            <FormField id="login-password" label="Пароль" error={errors.password}>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={values.password}
                onChange={handleChange}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
            </FormField>
            <AppButton type="submit" className="app-button-large auth-submit">
              {isSubmitting ? 'Вхід…' : 'Увійти'}
            </AppButton>
          </fieldset>
        </form>

        <p className="auth-switch">
          Ще немає акаунта?{' '}
          <Link to="/register" state={from ? { from } : undefined}>Зареєструватися</Link>
        </p>
      </div>
    </div>
  )
}
