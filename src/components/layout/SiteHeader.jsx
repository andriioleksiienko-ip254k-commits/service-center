import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import MainNav from '../navigation/MainNav.jsx'
import AppButton from '../ui/AppButton.jsx'
import NotificationBell from '../chat/NotificationBell.jsx'
import useAuth from '../../hooks/useAuth.js'
import useServiceSelection from '../../hooks/useServiceSelection.js'

// h1 належить сторінкам, тому назва застосунку в шапці є посиланням на головну.
// Л 4: гість бачить «Увійти» й «Зареєструватися», користувач — ім'я та «Вийти».
// Майстер заявок не оформлює, тому посилання «Оформити заявку» йому не показуємо.
export default function SiteHeader({ title, links }) {
  const { user, status, logout } = useAuth()
  const { selectedCount, clearSelection } = useServiceSelection()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const role = user?.role ?? 'guest'

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
      // Л 8 (дефект A): чернетка належить користувачу, який вийшов,
      // тож наступний користувач цієї вкладки її не бачить
      clearSelection()
      navigate('/', { replace: true })
    } catch {
      setLogoutError('Не вдалося вийти. Спробуйте ще раз.')
    }
  }

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="site-title" to="/">
          <span className="site-logo" aria-hidden="true">FX</span>
          {title}
        </Link>
        <MainNav links={links} role={role} />

        <div className="account-bar">
          {role !== 'technician' && (
            <Link className="cart-link" to="/repair-request">
              Оформити заявку ({selectedCount})
            </Link>
          )}

          {status === 'ready' && !user && (
            <>
              <Link className="nav-link" to="/login">Увійти</Link>
              <Link className="app-button app-button-primary header-button" to="/register">
                Зареєструватися
              </Link>
            </>
          )}

          {user && (
            <>
              <NotificationBell />
              <span className="account-name">
                {user.name}
                <span className="account-role">
                  {user.role === 'technician' ? 'майстер' : 'клієнт'}
                </span>
              </span>
              <AppButton variant="secondary" className="header-button" onClick={handleLogout}>
                Вийти
              </AppButton>
            </>
          )}
          {logoutError && <p role="alert" className="header-error">{logoutError}</p>}
        </div>
      </div>
    </header>
  )
}
