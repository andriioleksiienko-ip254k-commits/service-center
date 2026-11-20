import { useRef, useState } from 'react'
import PageHeading from '../components/ui/PageHeading.jsx'
import Section from '../components/ui/Section.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import RequestForm from '../components/requests/RequestForm.jsx'
import RequestSummary from '../components/requests/RequestSummary.jsx'
import { estimateTotal, validateRequest } from '../domain/requestValidation.js'
import useAliveRef from '../hooks/useAliveRef.js'

const emptyDraft = {
  deviceType: '', brand: '', model: '', problem: '', maxCost: '',
}
const FIELD_ORDER = ['deviceType', 'brand', 'model', 'problem', 'maxCost']

// Спільний редактор для оформлення (/repair-request) і редагування майстром.
// selectedServices: перевірені маршрутною сторінкою послуги заявки (Л 4: кілька);
// initialDraft: початкові поля; onSave(value): операція власника, повертає { ok, ... };
// onCancel: дія виходу; onDraftChange (необов'язково): зберегти введене поза сторінкою.
// children: блок над формою (наприклад, список послуг із кнопками видалення);
// без нього показується короткий перелік послуг.
// Власник чернетки й ознак перевірки: ця сторінка.
export default function RequestPage({
  title,
  selectedServices,
  initialDraft = emptyDraft,
  onSave,
  onCancel,
  onDraftChange,
  submitLabel = 'Зберегти заявку',
  cancelLabel = 'Вийти без збереження',
  children,
}) {
  // Чернетка зберігає числове поле рядком, щоб його можна було тимчасово очистити
  const initialValues = {
    deviceType: initialDraft.deviceType ?? '',
    brand: initialDraft.brand ?? '',
    model: initialDraft.model ?? '',
    problem: initialDraft.problem ?? '',
    maxCost: initialDraft.maxCost === undefined ? '' : String(initialDraft.maxCost),
  }
  const [draft, setDraft] = useState(() => ({ ...initialValues }))
  const [touched, setTouched] = useState({})
  const [attempted, setAttempted] = useState(false)
  const [operationError, setOperationError] = useState('')
  // Л 3.2: очікування асинхронного onSave; ref блокує повторне подання одразу
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitting = useRef(false)
  const alive = useAliveRef()

  // Перевірка завжди обчислюється з актуальних значень (не зберігається копією),
  // а показуються лише помилки полів, з яких вийшли, або всі після спроби подання.
  const serviceIds = selectedServices.map((service) => service.id)
  const serviceNames = selectedServices.map((service) => service.name).join(', ')
  const minTotal = estimateTotal(serviceIds, selectedServices)
  const validation = validateRequest({ ...draft, serviceIds }, selectedServices)
  const errors = Object.fromEntries(
    Object.entries(validation.errors).filter(([field]) => (
      attempted || touched[field] || (field === 'serviceIds' && serviceIds.length > 0)
    )),
  )
  const isDirty = FIELD_ORDER.some((field) => draft[field] !== initialValues[field])

  function handleFieldChange(field, value) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    onDraftChange?.(next)
    setOperationError('')
  }

  function handleFieldBlur(field) {
    setTouched((previous) => ({ ...previous, [field]: true }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting.current) return
    setAttempted(true)
    setOperationError('')

    // Некоректна форма не очищується й не перенаправляє: фокус на перше поле з помилкою
    if (!validation.ok) {
      const firstField = FIELD_ORDER.find((field) => validation.errors[field])
      if (firstField) event.currentTarget.elements.namedItem(firstField)?.focus()
      return
    }

    if (!onSave) {
      setOperationError('Збереження для цієї сторінки не підключено.')
      return
    }

    // Відмова операції показується в формі, введення залишається;
    // успіх обробляє маршрутна сторінка (перехід до деталей)
    submitting.current = true
    setIsSubmitting(true)
    try {
      const result = await onSave(validation.value)
      if (!result.ok && alive.current) {
        // Помилки полів від сервера показуємо загальним повідомленням;
        // введення й вибір послуг лишаються
        setOperationError(
          result.errors
            ? Object.values(result.errors).join(' ')
            : result.message || 'Не вдалося зберегти заявку.',
        )
      }
    } catch {
      if (alive.current) setOperationError('Не вдалося завершити збереження.')
    } finally {
      submitting.current = false
      if (alive.current) setIsSubmitting(false)
    }
  }

  function handleReset() {
    if (submitting.current || !isDirty) return
    if (!window.confirm('Відкинути введені зміни та відновити початкові поля?')) return
    setDraft({ ...initialValues })
    onDraftChange?.({ ...initialValues })
    setTouched({})
    setAttempted(false)
    setOperationError('')
  }

  function handleCancel() {
    if (submitting.current) return
    if (isDirty && !window.confirm('Вийти та відкинути незбережені зміни?')) return
    onCancel()
  }

  return (
    <>
      <PageHeading title={title} />
      <Section id="request" title="Дані заявки">
        {children ?? (
          <div className="selected-service card">
            <p>
              Послуги: <strong>{serviceNames}</strong>. Орієнтовно від {minTotal} грн.
            </p>
          </div>
        )}
        {/* Широкий екран: підсумок збоку; вузький: під полями (медіазапит у index.css) */}
        <div className="request-layout">
          <RequestForm
            idPrefix="request-draft"
            serviceName={serviceNames}
            draft={draft}
            errors={errors}
            operationError={operationError}
            minCost={minTotal}
            onFieldChange={handleFieldChange}
            onFieldBlur={handleFieldBlur}
            onSubmit={handleSubmit}
            onReset={handleReset}
            submitLabel={submitLabel}
            isSubmitting={isSubmitting}
          />
          <RequestSummary serviceName={serviceNames} minTotal={minTotal} draft={draft} />
        </div>
        <div className="request-page-footer">
          <AppButton variant="secondary" onClick={handleCancel} disabled={isSubmitting}>
            {cancelLabel}
          </AppButton>
        </div>
      </Section>
    </>
  )
}
