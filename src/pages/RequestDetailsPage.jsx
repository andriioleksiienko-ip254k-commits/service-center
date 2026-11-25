import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import useRequests from '../hooks/useRequests.js'
import useDeleteRequest from '../hooks/useDeleteRequest.js'
import useAliveRef from '../hooks/useAliveRef.js'
import NotFoundPage from './NotFoundPage.jsx'
import { servicesOfRequest } from '../domain/requestServices.js'
import { estimateTotal } from '../domain/requestValidation.js'
import StatusBadge from '../components/requests/StatusBadge.jsx'
import StatusForm from '../components/requests/StatusForm.jsx'
import ChatButton from '../components/chat/ChatButton.jsx'
import ReviewView from '../components/reviews/ReviewView.jsx'
import StatusHistory from '../components/requests/StatusHistory.jsx'
import { formatDateTime } from '../domain/formatDate.js'

// /requests/:requestId (лише майстер): збережений запис зі знімка провайдера.
// Л 4: повний список послуг заявки; вилучені з каталогу позначаються окремо.
// Л 5: поточний статус біля номера та форма «Змінити статус».
// Недоступність послуги впливає лише на нові замовлення, тут послуги показуються всі.
// Л 3.2: показується лише після успішного читання (RequestsGate), тому
// «Заявку не знайдено» не з'являється до завершення завантаження.
// Л 10: відповідальний майстер і «Взяти в роботу»; історія статусів під формою статусу.
export default function RequestDetailsPage({ items }) {
  const { requestId } = useParams()
  const navigate = useNavigate()
  const { requests, isMutating, updateRequestStatus, assignRequest } = useRequests()
  const pageAlive = useAliveRef()
  const activeId = useRef(requestId)
  useEffect(() => {
    activeId.current = requestId
    return () => { activeId.current = null }
  }, [requestId])
  const deleteWithConfirmation = useDeleteRequest(items)
  const [error, setError] = useState('')
  const [assignError, setAssignError] = useState('')
  const [assigning, setAssigning] = useState(false)
  const request = requests.find((entry) => entry.id === requestId)

  if (!request) {
    return (
      <NotFoundPage
        title="Заявку не знайдено"
        message="У поточній колекції немає заявки з таким номером."
      />
    )
  }

  const requestServices = servicesOfRequest(request, items)
  const hasMissing = requestServices.some((entry) => !entry.item)
  const total = estimateTotal(request.serviceIds, items)
  const path = `/requests/${encodeURIComponent(request.id)}`

  // Перехід лише після підтвердженого видалення й лише з актуальної сторінки
  async function handleDelete() {
    if (isMutating) return
    setError('')
    const result = await deleteWithConfirmation(request)
    if (!pageAlive.current || activeId.current !== request.id) return
    if (result.ok) navigate('/requests', { replace: true })
    else if (!result.cancelled) setError(result.message)
  }

  // Статус не змінюється: його майстер вибирає окремо у формі нижче
  async function handleAssign() {
    if (isMutating) return
    setAssignError('')
    setAssigning(true)
    const result = await assignRequest(request.id)
    if (!pageAlive.current) return
    setAssigning(false)
    if (!result.ok) setAssignError(result.message)
  }

  return (
    <>
      <div className="page-header">
        <div className="request-title">
          <PageHeading title={`Заявка ${request.id}`} />
          <StatusBadge status={request.status} />
        </div>
        <div className="page-header-actions">
          <ChatButton requestId={request.id} />
          <Link className="app-button app-button-primary" to={`${path}/edit`}>
            Редагувати заявку
          </Link>
        </div>
      </div>
      {error && <p role="alert" className="form-alert">{error}</p>}
      <section className="technician-panel" aria-labelledby="technician-panel-title">
        <h2 id="technician-panel-title" className="visually-hidden">Відповідальний майстер</h2>
        {request.technicianId ? (
          <p className="technician-assigned">
            Майстер: <strong>{request.technicianName || 'акаунт не знайдено'}</strong>
          </p>
        ) : (
          <>
            <p className="technician-unassigned">Майстра ще не призначено</p>
            <AppButton onClick={handleAssign} disabled={isMutating}>
              {assigning ? 'Призначення…' : 'Взяти в роботу'}
            </AppButton>
          </>
        )}
        {assignError && <p role="alert" className="form-alert form-alert-plain technician-error">{assignError}</p>}
      </section>
      {/* key: після збереження форма починає з нового поточного статусу */}
      <section className="status-panel" aria-labelledby="status-panel-title">
        <h2 id="status-panel-title" className="visually-hidden">Статус заявки</h2>
        <StatusForm
          key={`${request.id}-${request.status}`}
          status={request.status}
          disabled={isMutating}
          onSave={(status, message) => updateRequestStatus(request.id, status, message)}
        />
        <StatusHistory history={request.statusHistory ?? []} id="request-history" headingLevel={3} />
      </section>
      <article className="service-details" aria-label={`Дані заявки ${request.id}`}>
        <dl className="request-details">
          <dt>Послуги ({requestServices.length})</dt>
          <dd>
            <ul className="detail-services">
              {requestServices.map((entry) => (
                <li key={entry.id}>
                  {entry.item ? (
                    <>
                      <Link to={`/services/${encodeURIComponent(entry.id)}`}>{entry.name}</Link>
                      <span className="detail-service-price">від {entry.item.price} грн</span>
                    </>
                  ) : (
                    <span className="missing-service">
                      ⚠ Послуги <code>{entry.id}</code> більше немає в каталозі
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </dd>
          <dt>Орієнтовна сума</dt>
          <dd>
            від {total} грн
            {hasMissing && <span className="details-note"> (без вилучених послуг)</span>}
          </dd>
          <dt>Клієнт</dt>
          <dd>
            {request.customerName
              ? (
                <>
                  {request.customerName} · <a href={`mailto:${request.customerEmail}`}>{request.customerEmail}</a>
                  {request.customerPhone && (
                    <> · <a href={`tel:${request.customerPhone.replace(/\s/g, '')}`}>{request.customerPhone}</a></>
                  )}
                </>
              )
              : 'Не вказано (демонстраційний запис)'}
          </dd>
          <dt>Тип пристрою</dt>
          <dd>{request.deviceType}</dd>
          <dt>Виробник</dt>
          <dd>{request.brand}</dd>
          <dt>Модель</dt>
          <dd>{request.model || 'Не вказано'}</dd>
          <dt>Опис несправності</dt>
          <dd className="long-text">{request.problem}</dd>
          <dt>Бюджет (максимальна вартість)</dt>
          <dd><strong>{request.maxCost} грн</strong></dd>
        </dl>
        {request.createdAt && (
          <p className="details-note">Створено: {formatDateTime(request.createdAt)}</p>
        )}
        <div className="details-actions">
          <Link className="back-link" to="/requests">← До всіх заявок</Link>
        </div>
      </article>

      {/* Л 6: відгук клієнта — лише для читання */}
      <section className="customer-review card" aria-labelledby="customer-review-title">
        <h2 id="customer-review-title">Відгук клієнта</h2>
        {request.review
          ? <ReviewView review={request.review} />
          : <p className="details-note">Клієнт ще не залишив відгук.</p>}
      </section>

      {/* Видалення відокремлене від основних дій; підтвердження в useDeleteRequest */}
      <section className="danger-zone" aria-labelledby="delete-request-title">
        <div>
          <h2 id="delete-request-title">Видалення заявки</h2>
          <p>Запис буде вилучено без можливості відновлення.</p>
        </div>
        <AppButton variant="danger" onClick={handleDelete} disabled={isMutating}>
          {isMutating ? 'Видалення…' : 'Видалити заявку'}
        </AppButton>
      </section>
    </>
  )
}
