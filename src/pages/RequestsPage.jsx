import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import RequestFilters from '../components/requests/RequestFilters.jsx'
import RequestTable from '../components/requests/RequestTable.jsx'
import useRequests from '../hooks/useRequests.js'
import useRequestFilters from '../hooks/useRequestFilters.js'
import useDeleteRequest from '../hooks/useDeleteRequest.js'
import useAliveRef from '../hooks/useAliveRef.js'

// Індексна сторінка /requests (лише майстер): поточна колекція з RequestsProvider,
// пошук/фільтр/порядок з URL, видалення з підтвердженням.
// Л 3.2: сторінка відображається лише після успішного читання (RequestsGate),
// тому фільтри працюють тільки з підтвердженим знімком.
// Л 8 (оптимізація за вимірюванням): таблиця показує перші PAGE_SIZE знайдених
// заявок і кнопку «Показати ще». Пошук, фільтри й сортування працюють з усім
// списком; ліміт скидається, коли змінюються умови (рядок пошуку URL).
// Див. docs/coursework/09-performance.md.
export const PAGE_SIZE = 50

export default function RequestsPage({ items }) {
  const { requests, reload, isMutating } = useRequests()
  const pageAlive = useAliveRef()
  const filters = useRequestFilters(requests, items)
  const deleteWithConfirmation = useDeleteRequest(items)
  const [error, setError] = useState('')
  const [searchParams] = useSearchParams()
  const filterKey = searchParams.toString()
  // Ліміт належить конкретним умовам: будь-яка зміна умов — знову перші PAGE_SIZE.
  // Оновлення стану під час рендера при зміні вхідних даних — рекомендований React
  // спосіб «скинути стан» без useEffect (react.dev: storing information from previous renders).
  const [shown, setShown] = useState({ key: filterKey, limit: PAGE_SIZE })
  if (shown.key !== filterKey) setShown({ key: filterKey, limit: PAGE_SIZE })
  const limit = shown.key === filterKey ? shown.limit : PAGE_SIZE
  const visibleRows = filters.visibleRequests.slice(0, limit)
  const hiddenCount = filters.visibleRequests.length - visibleRows.length

  // Після видалення лишаємося в списку: він покаже оновлений знімок
  async function handleDelete(request) {
    setError('')
    const result = await deleteWithConfirmation(request)
    if (!pageAlive.current) return
    if (!result.ok && !result.cancelled) setError(result.message)
  }

  return (
    <>
      <div className="page-header">
        <PageHeading title="Заявки на ремонт" />
        <div className="page-header-actions">
          {/* Повторне читання тимчасово ховає сторінку, тому кнопки немає в редакторі */}
          <AppButton variant="secondary" disabled={isMutating} onClick={() => void reload()}>
            Оновити дані
          </AppButton>
        </div>
      </div>
      <RequestFilters
        items={items}
        query={filters.query}
        service={filters.service}
        sort={filters.sort}
        review={filters.review}
        rating={filters.rating}
        technician={filters.technician}
        technicians={filters.technicians}
        onTechnicianChange={filters.setTechnician}
        onQueryChange={filters.setQuery}
        onServiceChange={filters.setService}
        onSortChange={filters.setSort}
        onReviewChange={filters.setReview}
        onRatingChange={filters.setRating}
        onReset={filters.resetFilters}
      />
      <p className="results-count">Показано: {filters.visibleRequests.length} із {requests.length}</p>
      <p role="status" className="field-hint">{isMutating ? 'Опрацювання зміни…' : ''}</p>
      {error && <p role="alert" className="form-alert">{error}</p>}

      {/* Два різні порожні випадки: колекція порожня / записи є, але не відповідають умовам */}
      {requests.length === 0 ? (
        <EmptyState title="Заявок ще немає.">
          <p>Нові заявки з’являться тут, щойно клієнти їх оформлять.</p>
          <Link className="app-button app-button-secondary" to="/services">
            Переглянути каталог
          </Link>
        </EmptyState>
      ) : filters.visibleRequests.length === 0 ? (
        <EmptyState title="За цими умовами нічого не знайдено.">
          <AppButton variant="secondary" onClick={filters.resetFilters}>
            Скинути фільтри
          </AppButton>
        </EmptyState>
      ) : (
        <>
          <RequestTable
            requests={visibleRows}
            items={items}
            onDelete={handleDelete}
            disabled={isMutating}
          />
          {hiddenCount > 0 && (
            <div className="table-more">
              <p>Відображено {visibleRows.length} із {filters.visibleRequests.length} знайдених заявок.</p>
              <AppButton
                variant="secondary"
                onClick={() => setShown({ key: filterKey, limit: limit + PAGE_SIZE })}
              >
                Показати ще {Math.min(PAGE_SIZE, hiddenCount)}
              </AppButton>
            </div>
          )}
        </>
      )}
    </>
  )
}
