import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import FormField from '../components/ui/FormField.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import useAuth from '../hooks/useAuth.js'
import useServiceSelection from '../hooks/useServiceSelection.js'
import { validateRegistration } from '../domain/authValidation.js'
import { pathAfterLogin } from '../domain/authRedirect.js'

const FIELDS = [
  { name: 'name', label: 'Ім’я', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Електронна пошта', type: 'email', autoComplete: 'email' },
  {
    name: 'phone',
    label: 'Номер телефону',
    type: 'tel',
    autoComplete: 'tel',
    hint: 'Наприклад, +380 67 123 45 67 або 067 123 45 67. За ним теж можна входити.',
  },
  {
    name: 'password',
    label: 'Пароль',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'Не менше 8 символів.',
  },
  { name: 'passwordRepeat', label: 'Повторіть пароль', type: 'password', autoComplete: 'new-password' },
]

// /register — реєстрація клієнта. Роль customer призначається автоматично,
// поля вибору ролі немає. Л 4.1: після успіху — сторінка входу з повідомленням;
// адреса, з якої почали (наприклад, чернетка заявки), передається далі.
export default function RegisterPage() {
  const { user, register } = useAuth()
  const { selectedCount } = useServiceSelection()
  const location = useLocation()
  const navigate = useNavigate()
  const from = location.state?.from
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '', passwordRepeat: '' })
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
    const result = validateRegistration(values)
    setErrors(result.errors)
    if (!result.ok) {
      const firstField = FIELDS.find((field) => result.errors[field.name])
      if (firstField) event.currentTarget.elements.namedItem(firstField.name)?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      // Повтор пароля теж передаємо: сервіс перевіряє ті самі правила
      const created = await register({ ...result.value, passwordRepeat: values.passwordRepeat })
      navigate('/login', { replace: true, state: { from, registeredEmail: created.email } })
    } catch (error) {
      setErrors(error.errors ?? {})
      setFormError(error.message)
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <PageHeading title="Реєстрація клієнта" />
        <p className="page-lead">Акаунт потрібен, щоб надіслати заявку на ремонт.</p>
        {formError && <p role="alert" className="form-alert">{formError}</p>}

        <form noValidate onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <fieldset className="form-fieldset" disabled={isSubmitting}>
            <legend className="visually-hidden">Дані нового акаунта</legend>
            {FIELDS.map((field) => {
              const id = `register-${field.name}`
              const describedBy = [
                field.hint ? `${id}-hint` : '',
                errors[field.name] ? `${id}-error` : '',
              ].filter(Boolean).join(' ')
              return (
                <FormField
                  key={field.name}
                  id={id}
                  label={field.label}
                  hint={field.hint}
                  error={errors[field.name]}
                >
                  <input
                    id={id}
                    name={field.name}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    value={values[field.name]}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors[field.name])}
                    aria-describedby={describedBy || undefined}
                  />
                </FormField>
              )
            })}
            <AppButton type="submit" className="app-button-large auth-submit">
              {isSubmitting ? 'Реєстрація…' : 'Зареєструватися'}
            </AppButton>
          </fieldset>
        </form>

        <p className="auth-switch">
          Уже маєте акаунт?{' '}
          <Link to="/login" state={from ? { from } : undefined}>Увійти</Link>
        </p>
      </div>
    </div>
  )
}
