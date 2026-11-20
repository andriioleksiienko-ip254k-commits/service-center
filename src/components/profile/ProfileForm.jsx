import { useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import FormField from '../ui/FormField.jsx'
import useAuth from '../../hooks/useAuth.js'
import { validateProfile } from '../../domain/authValidation.js'

const FIELDS = [
  { name: 'name', label: 'Ім’я', type: 'text', autoComplete: 'name' },
  {
    name: 'email',
    label: 'Електронна пошта',
    type: 'email',
    autoComplete: 'email',
    hint: 'Адреса для входу. Після зміни входьте за новою адресою.',
  },
  {
    name: 'phone',
    label: 'Номер телефону',
    type: 'tel',
    autoComplete: 'tel',
    hint: 'Наприклад, +380 67 123 45 67. За номером теж можна входити.',
  },
]

// Л 6: «Особисті дані» в профілі клієнта. Л 6.1: телефон обов'язковий (за ним теж входять).
// Поля заповнюються з акаунта; «Зберегти зміни» оновлює запис користувача
// (id не змінюється), а AuthProvider одразу оновлює ім'я в шапці.
export default function ProfileForm() {
  const { user, updateProfile } = useAuth()
  const [values, setValues] = useState({
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((previous) => ({ ...previous, [name]: value }))
    setSaved(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return
    setFormError('')
    setSaved(false)
    const result = validateProfile(values)
    setErrors(result.errors)
    if (!result.ok) {
      const first = FIELDS.find((field) => result.errors[field.name])
      if (first) event.currentTarget.elements.namedItem(first.name)?.focus()
      return
    }

    setIsSaving(true)
    try {
      const updated = await updateProfile(result.value)
      // Показуємо збережені (нормалізовані) значення, наприклад пошту в нижньому регістрі
      setValues({ name: updated.name, email: updated.email, phone: updated.phone })
      setSaved(true)
    } catch (error) {
      setErrors(error.errors ?? {})
      setFormError(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="profile-form" noValidate onSubmit={handleSubmit} aria-busy={isSaving}>
      {/* Л 6.1: акаунти, створені до появи телефону, просимо додати номер */}
      {!user.phone && (
        <p className="draft-notice">Додайте номер телефону, щоб входити не лише за поштою, а й за ним.</p>
      )}
      {formError && <p role="alert" className="form-alert">{formError}</p>}
      <fieldset className="form-fieldset" disabled={isSaving}>
        <legend className="visually-hidden">Особисті дані</legend>
        {FIELDS.map((field) => {
          const id = `profile-${field.name}`
          const describedBy = [
            errors[field.name] ? `${id}-error` : '',
            field.hint ? `${id}-hint` : '',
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
        <div className="form-actions">
          <AppButton type="submit">{isSaving ? 'Збереження…' : 'Зберегти зміни'}</AppButton>
        </div>
      </fieldset>
      <p role="status" className={saved ? 'success-notice profile-saved' : 'visually-hidden'}>
        {saved ? 'Зміни збережено' : ''}
      </p>
    </form>
  )
}
