import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import useRequests from '../hooks/useRequests.js'
import useAliveRef from '../hooks/useAliveRef.js'
import RequestPage from './RequestPage.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { servicesOfRequest } from '../domain/requestServices.js'

// /requests/:requestId/edit
// Л 4: редагує лише майстер. Заявку вибирає параметр шляху, послуги — її serviceIds
// (список послуг тут не змінюється). Вибір клієнта з каталогу тут не використовується.
// Л 3.1: заявка шукається в поточній колекції RequestsProvider.
export default function RequestEditPage({ items }) {
  const { requestId } = useParams()
  const navigate = useNavigate()
  const { requests, updateRequest } = useRequests()
  const pageAlive = useAliveRef()
  // Актуальний id маршруту: відповідь для попередньої заявки не перенаправить з іншої
  const activeId = useRef(requestId)
  useEffect(() => {
    activeId.current = requestId
    return () => { activeId.current = null }
  }, [requestId])
  const request = requests.find((entry) => entry.id === requestId)

  if (!request) {
    return (
      <NotFoundPage
        title="Заявку не знайдено"
        message="Перевірте номер заявки в адресі."
      />
    )
  }

  const requestServices = servicesOfRequest(request, items)

  if (requestServices.some((entry) => !entry.item)) {
    return (
      <NotFoundPage
        title="Заявку не можна редагувати"
        message="Заявка посилається на послугу, якої вже немає в каталозі. Її можна лише переглянути або видалити."
      />
    )
  }

  // Операція оновлення: id запису не змінюється. Перехід лише після успіху;
  // після успіху відкриваються деталі збереженого запису.
  async function handleSave(value) {
    const result = await updateRequest(request.id, { ...value, serviceIds: request.serviceIds })
    if (result.ok && pageAlive.current && activeId.current === request.id) {
      navigate(`/requests/${encodeURIComponent(result.record.id)}`, { replace: true })
    }
    return result
  }

  return (
    <RequestPage
      key={`edit-${request.id}`}
      title={`Редагування заявки ${request.id}`}
      selectedServices={requestServices.map((entry) => entry.item)}
      initialDraft={{
        deviceType: request.deviceType,
        brand: request.brand,
        model: request.model,
        problem: request.problem,
        maxCost: request.maxCost,
      }}
      onSave={handleSave}
      submitLabel="Зберегти зміни"
      onCancel={() => navigate(`/requests/${encodeURIComponent(request.id)}`)}
      cancelLabel="Вийти без збереження"
    />
  )
}
