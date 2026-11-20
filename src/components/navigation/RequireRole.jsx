import { Link, Navigate, useLocation } from 'react-router'
import PageHeading from '../ui/PageHeading.jsx'
import useAuth from '../../hooks/useAuth.js'

// Л 4: захист сторінок у React. roles — хто може бачити вміст.
//   гість       -> сторінка входу; після входу повернемо на цю адресу (state.from)
//   інша роль   -> пояснення без даних
// Л 4.1: у локальному режимі сервіс заявок теж перевіряє роль за сесією (401/403).
// Л 6: redirects — куди одразу відправити іншу роль замість повідомлення,
// наприклад { technician: '/requests' } для профілю клієнта.
export default function RequireRole({ roles, redirects = {}, children }) {
  const { user, status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <section className="requests-state" aria-busy="true">
        <p role="status">Перевірка входу…</p>
      </section>
    )
  }

  if (!user) {
    const from = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  if (!roles.includes(user.role) && redirects[user.role]) {
    return <Navigate to={redirects[user.role]} replace />
  }

  if (!roles.includes(user.role)) {
    const isTechnician = user.role === 'technician'
    return (
      <div className="not-found">
        <p className="not-found-code" aria-hidden="true">403</p>
        <PageHeading title="Немає доступу" />
        <p>
          {isTechnician
            ? 'Оформлення заявок доступне лише клієнтам.'
            : 'Цей розділ доступний майстрам'}
        </p>
        <div className="state-actions">
          <Link className="app-button app-button-primary" to={isTechnician ? '/requests' : '/services'}>
            {isTechnician ? 'До списку заявок' : 'До каталогу послуг'}
          </Link>
        </div>
      </div>
    )
  }

  return children
}
