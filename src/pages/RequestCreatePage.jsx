import { Link, useNavigate, useSearchParams } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import useServiceSelection from '../hooks/useServiceSelection.js'
import useRequests from '../hooks/useRequests.js'
import useAliveRef from '../hooks/useAliveRef.js'
import RequestPage from './RequestPage.jsx'
import NotFoundPage from './NotFoundPage.jsx'

export default function RequestCreatePage({ items }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { selectedId, clearSelection } = useServiceSelection()
  const { createRequest } = useRequests()
  const pageAlive = useAliveRef()
  const serviceId = searchParams.get('serviceId')

  if (serviceId === null) {
    const lastSelectionSearch = selectedId
      ? `?${new URLSearchParams({ serviceId: selectedId })}`
      : null

    return (
      <>
        <PageHeading title="Нова заявка" />
        <EmptyState title="Спочатку виберіть послугу.">
          <p>Заявка створюється для конкретної послуги з каталогу.</p>
          <div className="state-actions">
            <Link className="app-button app-button-primary" to="/services">
              Відкрити каталог послуг
            </Link>
            {lastSelectionSearch && (
              <Link className="app-button app-button-secondary" to={lastSelectionSearch}>
                Використати останній вибір
              </Link>
            )}
          </div>
        </EmptyState>
      </>
    )
  }

  const item = items.find((entry) => entry.id === serviceId)

  if (!item) {
    return (
      <NotFoundPage
        title="Неможливо підготувати заявку"
        message="Послуги з параметра serviceId немає в каталозі."
      />
    )
  }

  async function handleSave(value) {
    const result = await createRequest({ ...value, serviceId: item.id })
    if (result.ok && pageAlive.current) {
      navigate(`/requests/${encodeURIComponent(result.record.id)}`, { replace: true })
    }
    return result
  }

  function handleCancel() {
    clearSelection()
    navigate('/services', { replace: true })
  }

  return (
    <RequestPage
      key={`new-${item.id}`}
      title="Нова заявка"
      item={item}
      onSave={handleSave}
      submitLabel="Створити заявку"
      onCancel={handleCancel}
      cancelLabel="Скасувати чернетку й очистити вибір"
    />
  )
}
