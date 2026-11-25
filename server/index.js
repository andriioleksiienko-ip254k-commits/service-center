import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import session from 'express-session'
import { PORT, SESSION_SECRET, technicianAccounts } from './config.js'
import { hashPassword, verifyPassword } from './passwords.js'
import { DATA_DIR, initStore, migrateRequests, readUsers, updateUsers } from './store.js'
import { HttpError } from './httpError.js'
import { formatPhone, normalizePhone } from '../src/domain/authValidation.js'
import { authRouter } from './routes/auth.js'
import { profileRouter } from './routes/profile.js'
import { requestsRouter } from './routes/requests.js'
import { notificationsRouter } from './routes/notifications.js'
import { techniciansRouter } from './routes/technicians.js'

// Л 7: сервер FixIT Service — спільні акаунти, профілі й заявки для всіх браузерів.
// Під час розробки Vite (порт 5173) пересилає запити /api сюди (vite.config.js),
// тому React використовує відносні адреси, а cookie сесії лишається first-party.

// Акаунти майстрів створюються або оновлюються з локальної конфігурації (server/.env)
async function syncTechnicians() {
  // Хеші рахуємо заздалегідь, щоб саме оновлення файлу було синхронним
  const prepared = []
  for (const account of technicianAccounts) {
    const email = account.email.trim().toLowerCase()
    const existing = readUsers().find((user) => user.email === email)
    const passwordHash = existing && (await verifyPassword(account.password, existing.passwordHash))
      ? existing.passwordHash
      : await hashPassword(account.password)
    prepared.push({ ...account, email, passwordHash, phone: formatPhone(normalizePhone(account.phone)) })
  }

  updateUsers((users) => {
    for (const account of prepared) {
      const existing = users.find((user) => user.email === account.email)
      if (existing) {
        Object.assign(existing, { name: account.name, role: 'technician', passwordHash: account.passwordHash })
        if (account.phone) existing.phone = account.phone
      } else {
        users.push({
          id: `tech-${users.length + 1}-${Date.now()}`,
          name: account.name,
          email: account.email,
          phone: account.phone,
          role: 'technician',
          passwordHash: account.passwordHash,
          createdAt: new Date().toISOString(),
        })
      }
    }
  })
  // Видно, які саме акаунти створено: зручно перевірити пошту для входу
  console.log(`[server] Акаунтів майстрів із конфігурації: ${prepared.length}`
    + (prepared.length ? ` (${prepared.map((account) => account.email).join(', ')})` : ''))
  if (prepared.length === 0) {
    console.warn('[server] Майстрів не задано: див. README, розділ «Акаунти майстрів».')
  }
}

const app = express()
app.use(express.json({ limit: '50kb' }))

// Серверна сесія: у cookie лише випадковий ідентифікатор, дані — на сервері.
// MemoryStore достатньо для навчального запуску: після перезапуску сервера
// потрібно увійти знову (акаунти й заявки при цьому зберігаються у файлах).
app.use(session({
  name: 'fixit.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true, // JavaScript сторінки не бачить cookie
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true', // true лише для HTTPS
    maxAge: 1000 * 60 * 60 * 8, // 8 годин
  },
}))

app.use('/api/auth', authRouter)
app.use('/api/profile', profileRouter)
app.use('/api/requests', requestsRouter)
app.use('/api/notifications', notificationsRouter)
app.use('/api/technicians', techniciansRouter)
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Невідомий маршрут API.' })
})

// Після npm run build сервер може віддавати й сам фронтенд з dist/
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method !== 'GET') {
      next()
      return
    }
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

// Обробник помилок: очікувані (HttpError) і неочікувані; деталі — лише в консолі сервера
app.use((error, req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json(error.body)
    return
  }
  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Некоректний JSON у запиті.' })
    return
  }
  console.error(error)
  if (error.code === 'STORE_WRITE') {
    res.status(500).json({ message: 'Не вдалося зберегти дані на сервері. Спробуйте ще раз.' })
    return
  }
  res.status(500).json({ message: 'Сервер тимчасово не може виконати дію. Спробуйте ще раз.' })
})

initStore()
await syncTechnicians()
// Л 10: після синхронізації майстрів — їхні фактичні id для призначення наявних заявок
migrateRequests()
app.listen(PORT, () => {
  console.log(`[server] FixIT Service API: http://localhost:${PORT}/api`)
  console.log(`[server] Дані: ${DATA_DIR} (users.json, requests.json)`)
})
