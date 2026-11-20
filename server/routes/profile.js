import { Router } from 'express'
import { samePhone, validateProfile } from '../../src/domain/authValidation.js'
import { requireRole } from '../middleware.js'
import { publicUser, updateUsers } from '../store.js'
import { HttpError } from '../httpError.js'

// Л 7: особисті дані поточного користувача.
//   PATCH /api/profile { name, email, phone } -> 200 { user } | 401 | 422 { errors }
// id, роль і пароль не змінюються, тому сесія й заявки лишаються прив'язаними.
// Пошта й телефон повторно перевіряються на унікальність.
export const profileRouter = Router()

profileRouter.patch('/', requireRole('customer', 'technician'), (req, res) => {
  const result = validateProfile(req.body)
  if (!result.ok) {
    res.status(422).json({ message: 'Перевірте поля форми.', errors: result.errors })
    return
  }
  const { name, email, phone } = result.value

  const user = updateUsers((users) => {
    const others = users.filter((entry) => entry.id !== req.user.id)
    const taken = {}
    if (others.some((entry) => entry.email === email)) {
      taken.email = 'Ця пошта вже використовується іншим акаунтом.'
    }
    if (others.some((entry) => samePhone(entry.phone, phone))) {
      taken.phone = 'Цей номер уже використовується іншим акаунтом.'
    }
    if (Object.keys(taken).length > 0) {
      throw new HttpError(422, { message: 'Пошта або телефон уже використовуються.', errors: taken })
    }
    const current = users.find((entry) => entry.id === req.user.id)
    Object.assign(current, { name, email, phone })
    return current
  })

  res.json({ user: publicUser(user) })
})
