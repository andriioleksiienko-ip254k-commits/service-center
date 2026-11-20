import { demoUsers } from '../data/users.js'
import {
  LOGIN_ERROR_MESSAGE,
  matchesLogin,
  normalizeEmail,
  samePhone,
  validateLogin,
  validateProfile,
  validateRegistration,
} from '../domain/authValidation.js'
import { ServiceError } from './ServiceError.js'

// Л 4.1: вхід і реєстрація без сервера — усе в localStorage цього браузера.
//   USERS_KEY    [{ id, name, email, phone, role, passwordSalt, passwordHash }]
//                Л 6.1: phone — номер для входу ('+380 67 123 45 67');
//                у старих акаунтах клієнтів може бути '' — його додають у профілі
//   SESSION_KEY  { userId } — лише id активного користувача
// Роль щоразу береться із запису користувача, а не із сесії.
// Пароль не зберігається: лише навчальний хеш SHA-256 (Web Crypto) із сіллю.
// Обмеження доступу діють у межах браузера й призначені лише для демонстрації.
export const USERS_KEY = 'fixit-service.users.v1'
export const SESSION_KEY = 'fixit-service.session.v1'


function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) {
    // Web Crypto доступний на localhost і https; за адресою http://192.168… — ні
    throw new ServiceError('Відкрийте застосунок за адресою http://localhost:5173.', {
      code: 'CONFIG',
    })
  }
  const data = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return toHex(new Uint8Array(digest))
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new ServiceError('Не вдалося зберегти дані в цьому браузері.', { code: 'STORAGE_WRITE' })
  }
}

// Список акаунтів; демонстраційні майстри додаються, якщо їх ще немає.
// Л 6.1: майстрам, збереженим раніше без телефону, номер додається з users.js
export function readUsers() {
  const stored = readJson(USERS_KEY, [])
  const users = Array.isArray(stored) ? stored.filter((user) => user && typeof user.email === 'string') : []
  let changed = !Array.isArray(stored)
  demoUsers.forEach((demo) => {
    const existing = users.find((user) => user.email === demo.email)
    if (!existing) {
      users.push({ ...demo })
      changed = true
    } else if (!existing.phone && !users.some((user) => samePhone(user.phone, demo.phone))) {
      existing.phone = demo.phone
      changed = true
    }
  })
  if (changed) writeJson(USERS_KEY, users)
  return users
}

// Дані користувача для інтерфейсу (без хешу)
function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: typeof user.phone === 'string' ? user.phone : '',
    role: user.role,
  }
}

// Поточний користувач за id із сесії; використовує й mockRequestService для перевірки ролі
export function getSessionUser() {
  const session = readJson(SESSION_KEY, null)
  if (!session?.userId) return null
  const user = readUsers().find((entry) => entry.id === session.userId)
  return user ? publicUser(user) : null
}

function makeId() {
  return `usr-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
}

export const localAuthService = {
  async getCurrentUser() {
    return getSessionUser()
  },

  async login(credentials) {
    const result = validateLogin(credentials)
    if (!result.ok) {
      throw new ServiceError('Перевірте поля форми.', { code: 'VALIDATION', errors: result.errors })
    }
    // Л 6.1: шукаємо за поштою або за номером телефону (у будь-якому форматі запису)
    const { password } = result.value
    const user = readUsers().find((entry) => matchesLogin(entry, result.value))
    // Одне повідомлення і для невідомої пошти/телефону, і для хибного пароля
    if (!user || (await hashPassword(password, user.passwordSalt)) !== user.passwordHash) {
      throw new ServiceError(LOGIN_ERROR_MESSAGE, { code: 'AUTH', status: 401 })
    }
    writeJson(SESSION_KEY, { userId: user.id })
    return publicUser(user)
  },

  // Реєстрація лише створює акаунт клієнта; увійти потрібно окремо
  async register(input) {
    const result = validateRegistration(input)
    if (!result.ok) {
      throw new ServiceError('Перевірте поля форми.', { code: 'VALIDATION', errors: result.errors })
    }
    const { name, phone, password } = result.value
    const email = normalizeEmail(result.value.email)
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
    const passwordHash = await hashPassword(password, salt)

    // Перевірка зайнятої пошти й телефону (включно з майстрами) одразу перед записом
    const users = readUsers()
    const errors = {}
    if (users.some((user) => user.email === email)) {
      errors.email = 'Ця пошта вже зареєстрована. Увійдіть або вкажіть іншу.'
    }
    if (users.some((user) => samePhone(user.phone, phone))) {
      errors.phone = 'Цей номер уже зареєстровано. Увійдіть або вкажіть інший.'
    }
    if (Object.keys(errors).length > 0) {
      throw new ServiceError('Акаунт із такими даними вже існує.', { code: 'VALIDATION', errors })
    }

    const user = { id: makeId(), name, email, phone, role: 'customer', passwordSalt: salt, passwordHash }
    writeJson(USERS_KEY, [...users, user])
    return publicUser(user)
  },

  // Л 6: оновлення особистих даних активного користувача.
  // id, роль і пароль не змінюються, тому сесія й зв'язок із заявками лишаються дійсними.
  // Нова пошта стає адресою для входу; вона не може належати іншому акаунту.
  async updateProfile(input) {
    const current = getSessionUser()
    if (!current) {
      throw new ServiceError('Увійдіть, щоб продовжити.', { code: 'HTTP', status: 401 })
    }
    const result = validateProfile(input)
    if (!result.ok) {
      throw new ServiceError('Перевірте поля форми.', { code: 'VALIDATION', errors: result.errors })
    }
    const { name, email, phone } = result.value
    const users = readUsers()
    const others = users.filter((user) => user.id !== current.id)
    const errors = {}
    if (others.some((user) => user.email === email)) {
      errors.email = 'Ця пошта вже використовується іншим акаунтом.'
    }
    if (others.some((user) => samePhone(user.phone, phone))) {
      errors.phone = 'Цей номер уже використовується іншим акаунтом.'
    }
    if (Object.keys(errors).length > 0) {
      throw new ServiceError('Пошта або телефон уже використовуються.', { code: 'VALIDATION', errors })
    }
    const nextUsers = users.map((user) => (
      user.id === current.id ? { ...user, name, email, phone } : user
    ))
    writeJson(USERS_KEY, nextUsers)
    return publicUser(nextUsers.find((user) => user.id === current.id))
  },

  // Вихід видаляє лише сесію; акаунти й заявки лишаються
  async logout() {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      // Сховище недоступне: сесії там і так немає
    }
  },
}
