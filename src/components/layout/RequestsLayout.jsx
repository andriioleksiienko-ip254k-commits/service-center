import { NavLink, Outlet } from 'react-router'
import RequestNotice from '../requests/RequestNotice.jsx'
import RequestsGate from '../requests/RequestsGate.jsx'
import RequestsProvider from '../../providers/RequestsProvider.jsx'
import useRequests from '../../hooks/useRequests.js'

// Вкладена оболонка розділу /requests — робоче місце майстра.
// Л 4: доступ перевіряє RequireRole (App.jsx), а дані — сервер.
// Колекцію заявок завантажує лише цей розділ (RequestsProvider тут, а не в AppLayout).
// Нові заявки клієнти оформлюють на /repair-request, тому вкладки «Нова заявка» немає.
export default function RequestsLayout() {
  return (
    <RequestsProvider>
      <RequestsSection />
    </RequestsProvider>
  )
}

function RequestsSection() {
  const { dataSource } = useRequests()

  return (
    <>
      <nav className="section-nav" aria-label="Навігація розділом заявок">
        <ul className="nav-list">
          <li>
            <NavLink
              to="."
              end
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              Список заявок
            </NavLink>
          </li>
        </ul>
      </nav>
      <p className="field-hint data-source-hint">
        {dataSource === 'mock'
          ? 'Локальний демонстраційний режим: заявки зберігаються в цьому браузері.'
          : 'Спільні заявки зберігаються на сервері FixIT Service (server/data/requests.json).'}
      </p>
      {/* Повідомлення в спільній оболонці розділу переживає перехід між його сторінками */}
      <RequestNotice />
      {/* Сторінки розділу бачать лише успішно завантажений знімок */}
      <RequestsGate>
        <Outlet />
      </RequestsGate>
    </>
  )
}
