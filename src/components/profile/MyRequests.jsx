import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import AppButton from '../ui/AppButton.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import MyRequestCard from './MyRequestCard.jsx'
import { requestService } from '../../services/requestService.js'
import { errorMessage } from '../../services/ServiceError.js'

// Л 6: «Мої заявки» — лише заявки активного клієнта (requestService.getMine),
// від найновішої до найстарішої. Після завантаження розкрита перша заявка;
// одночасно розкрита одна, повторне натискання згортає.
export default function MyRequests({ items }) {
  const [state, setState] = useState({ status: 'loading', requests: [], error: '' })
  const [openId, setOpenId] = useState(null)

  // Початковий стан уже 'loading'; повторна спроба вмикає його в обробнику кнопки
  const load = useCallback((signal) => {
    requestService.getMine({ signal })
      .then((requests) => {
        setState({ status: 'ready', requests, error: '' })
        setOpenId(requests[0]?.id ?? null) // найновіша заявка відкрита одразу
      })
      .catch((cause) => {
        if (cause?.name === 'AbortError') return
        setState({ status: 'error', requests: [], error: errorMessage(cause) })
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  function handleRetry() {
    setState({ status: 'loading', requests: [], error: '' })
    load()
  }

  function handleToggle(id) {
    setOpenId((current) => (current === id ? null : id))
  }

  // Заявка з новим відгуком замінює стару в списку
  function handleReviewSaved(record) {
    setState((previous) => ({
      ...previous,
      requests: previous.requests.map((entry) => (entry.id === record.id ? record : entry)),
    }))
  }

  if (state.status === 'loading') {
    return (
      <div className="requests-state" aria-busy="true">
        <p role="status">Завантаження заявок…</p>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="requests-state">
        <p role="alert" className="form-alert">Не вдалося завантажити заявки. {state.error}</p>
        <AppButton variant="secondary" onClick={handleRetry}>Спробувати ще раз</AppButton>
      </div>
    )
  }

  if (state.requests.length === 0) {
    return (
      <EmptyState title="У вас ще немає заявок">
        <Link className="app-button app-button-primary" to="/services">Переглянути послуги</Link>
      </EmptyState>
    )
  }

  return (
    <div className="my-requests">
      {state.requests.map((request) => (
        <MyRequestCard
          key={request.id}
          request={request}
          items={items}
          expanded={openId === request.id}
          onToggle={handleToggle}
          onReviewSaved={handleReviewSaved}
        />
      ))}
    </div>
  )
}
