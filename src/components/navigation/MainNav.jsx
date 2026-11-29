import { NavLink } from 'react-router'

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
