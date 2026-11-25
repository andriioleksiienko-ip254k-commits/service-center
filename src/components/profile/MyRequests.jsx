import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import AppButton from '../ui/AppButton.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import MyRequestCard from './MyRequestCard.jsx'
import { requestService } from '../../services/requestService.js'
import useChat from '../../hooks/useChat.js'
import { errorMessage } from '../../services/ServiceError.js'

// Л 6: «Мої заявки» — лише заявки активного клієнта (requestService.getMine),
// від найновішої до найстарішої. Після завантаження розкрита перша заявка;
// одночасно розкрита одна, повторне натискання згортає.
// Л 9: «Оновити заявки» повторно читає лише заявки поточного клієнта без перезавантаження:
// список під час запиту не зникає (розкрита картка й прокрутка лишаються), форма профілю
// не зачіпається; у разі помилки лишається попередній список і повідомлення.
export default function MyRequests({ items }) {
  const [state, setState] = useState({ status: 'loading', requests: [], error: '' })
  const [openId, setOpenId] = useState(null)
  const [refresh, setRefresh] = useState({ busy: false, error: '' })
  const { refreshNotifications } = useChat()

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

  async function handleRefresh() {
    setRefresh({ busy: true, error: '' })
    try {
      const requests = await requestService.getMine()
      setState({ status: 'ready', requests, error: '' })
      // Та сама заявка лишається розкритою, якщо вона досі є у списку
      setOpenId((current) => (requests.some((request) => request.id === current) ? current : null))
      setRefresh({ busy: false, error: '' })
      refreshNotifications() // кружечки й дзвіночок — теж свіжі
    } catch {
      setRefresh({ busy: false, error: 'Не вдалося оновити заявки. Спробуйте ще раз' })
    }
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

  const header = (
    <div className="section-header">
      <h2 id="profile-requests-title">Мої заявки</h2>
      {state.status === 'ready' && (
        <AppButton variant="secondary" onClick={handleRefresh} disabled={refresh.busy}>
          {refresh.busy ? 'Оновлення…' : 'Оновити заявки'}
        </AppButton>
      )}
    </div>
  )
  const refreshError = refresh.error && <p role="alert" className="form-alert form-alert-plain">{refresh.error}</p>

  let content
  if (state.status === 'loading') {
    content = (
      <div className="requests-state" aria-busy="true">
        <p role="status">Завантаження заявок…</p>
      </div>
    )
  } else if (state.status === 'error') {
    content = (
      <div className="requests-state">
        <p role="alert" className="form-alert">Не вдалося завантажити заявки. {state.error}</p>
        <AppButton variant="secondary" onClick={handleRetry}>Спробувати ще раз</AppButton>
      </div>
    )
  } else if (state.requests.length === 0) {
    content = (
      <EmptyState title="У вас ще немає заявок">
        <Link className="app-button app-button-primary" to="/services">Переглянути послуги</Link>
      </EmptyState>
    )
  } else {
    content = (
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

  return (
    <>
      {header}
      {refreshError}
      {content}
    </>
  )
}
