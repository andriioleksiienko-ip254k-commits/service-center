import { readUsers } from './store.js'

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
