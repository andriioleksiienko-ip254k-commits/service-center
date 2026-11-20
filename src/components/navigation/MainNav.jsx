import { NavLink } from 'react-router'

// links: масив { to, label, end, roles }, адреси без повторів.
// end обмежує збіг кінцем адреси (потрібен лише для пункту «Головна»).
// Л 4: roles — для кого пункт видно ('guest', 'customer', 'technician');
// без roles пункт бачать усі. Права доступу до сторінок перевіряє RequireRole і сервер.
export default function MainNav({ links, role = 'guest' }) {
  const visibleLinks = links.filter((link) => !link.roles || link.roles.includes(role))

  return (
    <nav aria-label="Основна навігація">
      <ul className="nav-list">
        {visibleLinks.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end={link.end}
              className={({ isActive }) => (
                isActive ? 'nav-link active' : 'nav-link'
              )}
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
