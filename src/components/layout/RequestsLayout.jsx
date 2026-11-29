import { NavLink, Outlet } from 'react-router'
import RequestNotice from '../requests/RequestNotice.jsx'
import RequestsGate from '../requests/RequestsGate.jsx'
import RequestsProvider from '../../providers/RequestsProvider.jsx'
import useRequests from '../../hooks/useRequests.js'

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
      <RequestNotice />
      <RequestsGate>
        <Outlet />
      </RequestsGate>
    </>
  )
}
