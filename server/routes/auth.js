import crypto from 'node:crypto'
import { Router } from 'express'
import {
  LOGIN_ERROR_MESSAGE,
  matchesLogin,
  samePhone,
  validateLogin,
  validateRegistration,
} from '../../src/domain/authValidation.js'
import { hashPassword, verifyPassword } from '../passwords.js'
import { publicUser, readUsers, updateUsers } from '../store.js'
import { HttpError } from '../httpError.js'

// Реєстрація клієнтів, вхід, вихід і поточний користувач.
//   POST /api/auth/register  -> 201 { user }   | 422 { errors } | 409 { errors }
//   POST /api/auth/login     -> 200 { user }   | 422 { errors } | 401 { message }
//   POST /api/auth/logout    -> 204, сесію завершено
//   GET  /api/auth/me        -> 200 { user } або { user: null }
// Профіль — server/routes/profile.js (PATCH /api/profile).
export const authRouter = Router()

// Нова сесія після входу: старий ідентифікатор cookie більше не діє
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error)
        return
      }
      req.session.userId = user.id
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()))
    })
  })
}

authRouter.post('/register', async (req, res) => {
  const result = validateRegistration(req.body)
  if (!result.ok) {
    res.status(422).json({ message: 'Перевірте поля форми.', errors: result.errors })
    return
  }

  const { name, email, phone, password } = result.value
  // Хеш рахуємо до читання файлу: між читанням і записом немає await
  const passwordHash = await hashPassword(password)

  const user = updateUsers((users) => {
    const taken = {}
    if (users.some((entry) => entry.email === email)) {
      taken.email = 'Ця пошта вже зареєстрована. Увійдіть або вкажіть іншу.'
    }
    if (users.some((entry) => samePhone(entry.phone, phone))) {
      taken.phone = 'Цей номер уже зареєстровано. Увійдіть або вкажіть інший.'
    }
    if (Object.keys(taken).length > 0) {
      throw new HttpError(409, { message: 'Акаунт із такими даними вже існує.', errors: taken })
    }
    // Роль призначає сервер: публічна реєстрація створює лише клієнтів
    const created = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      role: 'customer',
      passwordHash,
      createdAt: new Date().toISOString(),
    }
    users.push(created)
    return created
  })

  // Реєстрація не виконує вхід — користувач входить окремо
  res.status(201).json({ user: publicUser(user) })
})

authRouter.post('/login', async (req, res) => {
  const result = validateLogin(req.body)
  if (!result.ok) {
    res.status(422).json({ message: 'Перевірте поля форми.', errors: result.errors })
    return
  }

  // Вхід за поштою або телефоном
  const { password } = result.value
  const user = readUsers().find((entry) => matchesLogin(entry, result.value))
  // Однакова відповідь для невідомої пошти/телефону й хибного пароля
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    res.status(401).json({ message: LOGIN_ERROR_MESSAGE })
    return
  }

  await startSession(req, user)
  res.json({ user: publicUser(user) })
})

authRouter.post('/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      next(error)
      return
    }
    res.clearCookie('fixit.sid')
    res.status(204).end()
  })
})

authRouter.get('/me', (req, res) => {
  const user = req.session.userId
    ? readUsers().find((entry) => entry.id === req.session.userId)
    : null
  res.json({ user: user ? publicUser(user) : null })
})
