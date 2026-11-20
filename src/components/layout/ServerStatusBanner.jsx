import useAuth from '../../hooks/useAuth.js'

// Л 7: якщо під час відкриття сайту сервер не відповів (GET /api/auth/me),
// пояснюємо причину. Каталог працює й без сервера, а вхід і заявки — ні.
export default function ServerStatusBanner() {
  const { sessionError } = useAuth()
  if (!sessionError) return null

  return (
    <div className="server-banner" role="alert">
      <p>
        {sessionError} Каталог послуг доступний, а вхід, профіль і заявки запрацюють після запуску сервера.
      </p>
      <button type="button" className="app-button app-button-secondary" onClick={() => window.location.reload()}>
        Оновити сторінку
      </button>
    </div>
  )
}
