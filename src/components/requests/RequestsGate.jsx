import useRequests from '../../hooks/useRequests.js'
import AppButton from '../ui/AppButton.jsx'

// Сторінки розділу заявок показуються лише після успішного читання знімка:
// до цього не можна стверджувати ні «заявок немає», ні «заявку не знайдено».
export default function RequestsGate({ children }) {
  const { status, error, reload } = useRequests()

  if (status === 'loading') {
    return (
      <section aria-busy="true" aria-label="Заявки" className="requests-state">
        <p role="status">Завантаження заявок…</p>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section aria-label="Помилка завантаження" className="requests-state">
        <p role="alert" className="form-alert">Не вдалося завантажити заявки. {error}</p>
        <AppButton onClick={() => void reload()}>Спробувати ще раз</AppButton>
      </section>
    )
  }

  return children
}
