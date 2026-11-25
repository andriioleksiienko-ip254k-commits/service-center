import { useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import FormField from '../ui/FormField.jsx'
import { REQUEST_STATUSES } from '../../data/requestStatuses.js'
import { CHAT_MESSAGE_MAX, CLARIFICATION_STATUS, validateStatusMessage } from '../../domain/chat.js'

// Л 5: «Змінити статус» у деталях заявки (лише майстер).
// Список — усі статуси, «Оплачена» виставляється вручну.
// Л 9: для «Потребує уточнення» — обов'язкове поле «Що потрібно уточнити?».
// onSave(status, message) надсилає статус і пояснення одним запитом і повертає { ok, message };
// якщо збереження не вдалося, введений текст лишається у формі.
export default function StatusForm({ status, onSave, disabled }) {
  const [value, setValue] = useState(status)
  const [message, setMessage] = useState('')
  const [messageError, setMessageError] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const needsMessage = value === CLARIFICATION_STATUS

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving || value === status) return
    setError('')
    const checked = validateStatusMessage(value, needsMessage ? message : '')
    if (!checked.ok) {
      setMessageError(checked.error)
      event.currentTarget.elements.namedItem('clarification')?.focus()
      return
    }
    setMessageError('')
    setIsSaving(true)
    const result = await onSave(value, checked.value)
    setIsSaving(false)
    if (!result.ok) {
      // Помилка поля від сервера показується під полем, решта — під формою
      if (result.errors?.message) setMessageError(result.errors.message)
      else setError(result.message || 'Не вдалося змінити статус.')
    }
  }

  return (
    <form className="status-form" onSubmit={handleSubmit} aria-busy={isSaving} noValidate>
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

      {needsMessage && (
        <FormField
          id="request-clarification"
          label="Що потрібно уточнити? (обов’язково)"
          hint="Повідомлення побачить клієнт у чаті заявки."
          error={messageError}
        >
          <textarea
            id="request-clarification"
            name="clarification"
            rows={3}
            maxLength={CHAT_MESSAGE_MAX}
            value={message}
            onChange={(event) => {
              setMessage(event.target.value)
              setMessageError('')
            }}
            disabled={disabled || isSaving}
            aria-invalid={Boolean(messageError)}
            aria-describedby={[
              messageError ? 'request-clarification-error' : '',
              'request-clarification-hint',
            ].filter(Boolean).join(' ')}
            placeholder="Наприклад: після діагностики виявили, що батарею потрібно замінити. Чи погоджуєтеся ви на встановлення сумісної батареї?"
          />
        </FormField>
      )}

      <AppButton type="submit" disabled={disabled || isSaving || value === status}>
        {isSaving ? 'Збереження…' : 'Зберегти статус'}
      </AppButton>
      {error && <p role="alert" className="field-error status-form-error">{error}</p>}
    </form>
  )
}
