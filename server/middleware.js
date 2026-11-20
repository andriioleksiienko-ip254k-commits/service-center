import { readUsers } from './store.js'

// Л 4: перевірка сесії та ролі для серверних маршрутів.
// Роль береться з актуального запису користувача в users.json, а не з cookie.
// 401 — користувач не увійшов (або акаунт зник), 403 — роль не підходить.
export function requireRole(...roles) {
  return (req, res, next) => {
    const userId = req.session.userId
    const user = userId ? readUsers().find((entry) => entry.id === userId) : null
    if (!user) {
      res.status(401).json({ message: 'Увійдіть, щоб продовжити.' })
      return
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ message: 'Ця дія недоступна для вашої ролі.' })
      return
    }
    req.user = user
    next()
  }
}
