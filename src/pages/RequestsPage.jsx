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

export const PAGE_SIZE = 50

export default function RequestsPage({ items }) {
  const { requests, reload, isMutating } = useRequests()
  const pageAlive = useAliveRef()
  const filters = useRequestFilters(requests, items)
  const deleteWithConfirmation = useDeleteRequest(items)
  const [error, setError] = useState('')
  const [searchParams] = useSearchParams()
  const filterKey = searchParams.toString()
  const [shown, setShown] = useState({ key: filterKey, limit: PAGE_SIZE })
  if (shown.key !== filterKey) setShown({ key: filterKey, limit: PAGE_SIZE })
  const limit = shown.key === filterKey ? shown.limit : PAGE_SIZE
  const visibleRows = filters.visibleRequests.slice(0, limit)
  const hiddenCount = filters.visibleRequests.length - visibleRows.length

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
