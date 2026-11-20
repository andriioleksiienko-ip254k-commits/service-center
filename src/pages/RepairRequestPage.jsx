import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import AvailabilityBadge from '../components/catalog/AvailabilityBadge.jsx'
import useServiceSelection from '../hooks/useServiceSelection.js'
import { requestService } from '../services/requestService.js'
import { errorMessage } from '../services/ServiceError.js'
import { estimateTotal } from '../domain/requestValidation.js'
import { quotedNames, unavailableServices } from '../domain/serviceFilters.js'
import { services } from '../data/services.js'
import RequestPage from './RequestPage.jsx'

// /repair-request — «Оформлення заявки» (лише для клієнта, див. App.jsx).
// Одна заявка = один пристрій і кілька робіт. Послуги й поля форми беруться
// зі спільного вибору (sessionStorage), тому перехід до каталогу за ще однією
// послугою не стирає введене. Після успіху чернетка очищується, а клієнт
// лишається на сторінці підтвердження з номером заявки.
export default function RepairRequestPage() {
  const navigate = useNavigate()
  const {
    selectedItems,
    selectedIds,
    draft,
    removeService,
    saveDraft,
    clearSelection,
  } = useServiceSelection()
  const [submitted, setSubmitted] = useState(null)

  if (submitted) {
    return (
      <div className="confirmation card" role="status">
        <p className="confirmation-mark" aria-hidden="true">✓</p>
        <PageHeading title="Заявку прийнято" />
        <p className="confirmation-number">
          Номер заявки: <strong>{submitted.record.id}</strong>
        </p>
        <p>Послуги: {submitted.names.join(', ')}.</p>
        <p className="details-note">
          Майстер перегляне заявку та зв’яжеться з вами для погодження ремонту.
        </p>
        <div className="state-actions">
          <Link className="app-button app-button-primary" to="/services">До каталогу послуг</Link>
        </div>
      </div>
    )
  }

  if (selectedItems.length === 0) {
    return (
      <>
        <PageHeading title="Оформлення заявки" />
        <EmptyState title="Ви ще не додали жодної послуги.">
          <p>Додайте до заявки одну або кілька послуг для того самого пристрою.</p>
          <div className="state-actions">
            <Link className="app-button app-button-primary" to="/services">
              Перейти до каталогу
            </Link>
          </div>
        </EmptyState>
      </>
    )
  }

  const total = estimateTotal(selectedIds, selectedItems)
  // Л 5: послуги з чернетки, які стали недоступними (дані беруться з каталогу щоразу)
  const unavailableItems = unavailableServices(selectedIds, services)
  const unavailableNames = quotedNames(unavailableItems)

  // Збереження через сервіс заявок; відмова повертається формі, поля й вибір лишаються
  async function handleSave(value) {
    // Перед надсиланням перевіряємо актуальну доступність усіх вибраних послуг
    if (unavailableItems.length > 0) {
      return {
        ok: false,
        message: `Тимчасово недоступні для замовлення: ${unavailableNames}. Приберіть їх, щоб надіслати заявку.`,
      }
    }
    try {
      const record = await requestService.create(value)
      const names = selectedItems.map((item) => item.name)
      setSubmitted({ record, names })
      clearSelection()
      return { ok: true, record }
    } catch (error) {
      return { ok: false, message: errorMessage(error), errors: error?.errors }
    }
  }

  function handleCancel() {
    clearSelection()
    navigate('/services', { replace: true })
  }

  return (
    <RequestPage
      key="repair-request"
      title="Оформлення заявки"
      selectedServices={selectedItems}
      initialDraft={draft}
      onDraftChange={saveDraft}
      onSave={handleSave}
      submitLabel="Надіслати заявку"
      onCancel={handleCancel}
      cancelLabel="Очистити чернетку"
    >
      <div className="selected-list card">
        <h3>Вибрані послуги ({selectedItems.length})</h3>
        {unavailableItems.length > 0 && (
          <p role="alert" className="form-alert form-alert-plain">
            Тимчасово недоступні для замовлення: {unavailableNames}. Приберіть їх, щоб надіслати заявку.
            Інші послуги й введені дані збережено.
          </p>
        )}
        <ul>
          {selectedItems.map((item) => (
            <li key={item.id} className={item.available ? '' : 'selected-unavailable'}>
              <div className="selected-list-info">
                <Link to={`/services/${encodeURIComponent(item.id)}`}>{item.name}</Link>
                <span className="selected-list-meta">
                  від {item.price} грн <AvailabilityBadge available={item.available} />
                </span>
                {!item.available && (
                  <span className="selected-unavailable-note">
                    Зараз цю послугу не можна замовити — приберіть її із заявки.
                  </span>
                )}
              </div>
              <AppButton variant="danger" onClick={() => removeService(item.id)}>
                Прибрати<span className="visually-hidden"> «{item.name}»</span>
              </AppButton>
            </li>
          ))}
        </ul>
        <div className="selected-list-footer">
          <p className="selected-total">
            Орієнтовна сума: <strong>від {total} грн</strong>
          </p>
          <Link className="back-link" to="/services">+ Додати ще послуги</Link>
        </div>
      </div>
    </RequestPage>
  )
}
