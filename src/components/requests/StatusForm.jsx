import { useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import FormField from '../ui/FormField.jsx'
import { REQUEST_STATUSES } from '../../data/requestStatuses.js'

// Л 5: «Змінити статус» у деталях заявки (лише майстер).
// Список — усі статуси, «Оплачена» виставляється вручну.
// onSave(status) повертає { ok, message }; повідомлення про успіх показує
// RequestNotice розділу заявок («Статус заявки оновлено»).
export default function StatusForm({ status, onSave, disabled }) {
  const [value, setValue] = useState(status)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving || value === status) return
    setError('')
    setIsSaving(true)
    const result = await onSave(value)
    setIsSaving(false)
    if (!result.ok) setError(result.message || 'Не вдалося змінити статус.')
  }

  return (
    <form className="status-form" onSubmit={handleSubmit} aria-busy={isSaving}>
      <FormField id="request-status" label="Змінити статус">
        <select
          id="request-status"
          name="status"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={disabled || isSaving}
        >
          {REQUEST_STATUSES.map((entry) => (
            <option key={entry.code} value={entry.code}>{entry.label}</option>
          ))}
        </select>
      </FormField>
      <AppButton type="submit" disabled={disabled || isSaving || value === status}>
        {isSaving ? 'Збереження…' : 'Зберегти статус'}
      </AppButton>
      {error && <p role="alert" className="field-error status-form-error">{error}</p>}
    </form>
  )
}
