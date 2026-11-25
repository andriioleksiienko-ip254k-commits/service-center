import crypto from 'node:crypto'
import { Router } from 'express'
import { services } from '../../src/data/services.js'
import { serviceIdsOf, validateRequest } from '../../src/domain/requestValidation.js'
import { normalizeReview, validateReview } from '../../src/domain/reviewValidation.js'
import { DEFAULT_STATUS, isRequestStatus, normalizeStatus } from '../../src/data/requestStatuses.js'
import { quotedNames, unavailableServices } from '../../src/domain/serviceFilters.js'
import { newestFirst } from '../../src/domain/requestFilters.js'
import { requireRole } from '../middleware.js'
import { readRequests, readUsers, updateRequests } from '../store.js'
import { HttpError } from '../httpError.js'
import {
  chatSummary,
  isLaterMessage,
  messagesOf,
  readsOf,
  validateMessage,
  validateStatusMessage,
} from '../../src/domain/chat.js'
import {
  initialHistory,
  statusHistoryOf,
  technicianIdOf,
  withStatusChange,
} from '../../src/domain/statusHistory.js'

// Заявки на ремонт (server/data/requests.json).
//   GET    /api/requests             майстер -> 200 [усі заявки]
//   GET    /api/requests/mine        клієнт  -> 200 [власні заявки, новіші першими]
//   GET    /api/requests/:id         майстер -> 200 заявка | 404
//   POST   /api/requests             клієнт  -> 201 нова заявка | 422 { errors }
//   PUT    /api/requests/:id         майстер -> 200 заявка | 404 | 422 (статус і відгук не змінюються)
//   PATCH  /api/requests/:id/status  майстер -> 200 заявка | 404 | 422
//   POST   /api/requests/:id/review  клієнт  -> 200 заявка з відгуком | 403 | 404 | 422
//   DELETE /api/requests/:id         майстер -> 204 | 404
// Л 9 — чат у межах заявки (клієнт-власник або майстер):
//   GET    /api/requests/:id/messages        -> 200 { requestId, status, messages, lastReadId }
//   POST   /api/requests/:id/messages {text} -> 201 { message }
//   POST   /api/requests/:id/read {messageId}-> 200 { chat }  (позначка прочитання поточного користувача)
//   PATCH  /api/requests/:id/status {status, message} — «Потребує уточнення» вимагає пояснення,
//          статус і повідомлення записуються одним оновленням заявки
// Л 10 — історія статусів і відповідальний майстер:
//   кожна заявка має statusHistory [{ status, changedAt }] і technicianId ('' — не призначено);
//   POST   /api/requests/:id/assign  майстер -> 200 заявка з technicianId із сесії
//                                    | 409 { message, request } якщо заявку вже взяв інший майстер
// Без сесії — 401, з іншою роллю — 403 (requireRole). Власника заявки
// визначає сесія (req.user.id), а не дані з браузера.
export const requestsRouter = Router()

// Відповідь для React: старий запис { serviceId } стає { serviceIds: [..] },
// відсутній статус — 'new'. Ім'я, пошту й телефон клієнта беремо з його акаунта.
// Л 9: самі повідомлення й позначки прочитання не входять у список заявок —
// замість них короткий підсумок чату для поточного користувача (viewerId).
function toResponse(record, users, viewer) {
  const { serviceId: _legacy, messages: _messages, reads: _reads, ...rest } = record
  const customer = users.find((user) => user.id === record.customerId)
  return {
    ...rest,
    serviceIds: serviceIdsOf(record),
    status: normalizeStatus(record.status),
    review: normalizeReview(record.review),
    customerId: record.customerId ?? '',
    createdAt: record.createdAt ?? '',
    customerName: customer?.name ?? '',
    customerEmail: customer?.email ?? '',
    customerPhone: customer?.phone ?? '',
    chat: chatSummary(record, viewer),
    // Л 10: ім'я майстра — з його акаунта; дати історії — лише ті, що є в даних
    statusHistory: statusHistoryOf(record),
    technicianId: technicianIdOf(record),
    technicianName: technicianNameOf(record, users),
  }
}

function technicianNameOf(record, users) {
  const id = technicianIdOf(record)
  if (!id) return ''
  return users.find((user) => user.id === id && user.role === 'technician')?.name ?? ''
}

// Л 9: доступ до розмови — майстер (бачить усі заявки свого розділу) або клієнт-власник
function assertChatAccess(user, record) {
  if (user.role === 'technician') return
  if (user.role === 'customer' && record.customerId === user.id) return
  throw new HttpError(403, { message: 'Ця розмова вам недоступна.' })
}

// Нове повідомлення: автора, його роль і час визначає сервер (за сесією)
function newMessage(author, text) {
  return {
    id: `msg-${crypto.randomUUID()}`,
    authorId: author.id,
    authorRole: author.role,
    text,
    createdAt: new Date().toISOString(),
  }
}

// Повідомлення для React з ім'ям і роллю автора
function toMessageResponse(message, users, viewerId) {
  const author = users.find((user) => user.id === message.authorId)
  return {
    ...message,
    authorName: author?.name ?? 'Користувач',
    authorRole: author?.role ?? message.authorRole ?? '',
    own: message.authorId === viewerId,
  }
}

function notFound() {
  return new HttpError(404, { message: 'Заявку не знайдено.' })
}

function validationError(errors) {
  return new HttpError(422, { message: 'Перевірте поля заявки.', errors })
}

// Знаходить заявку в актуальних даних або зупиняє операцію з 404
function findIndexOrThrow(data, id) {
  const index = data.requests.findIndex((record) => record.id === id)
  if (index === -1) throw notFound()
  return index
}

// Перевірка полів заявки й каталогу (ті самі правила, що й у браузері)
function validatedInput(body) {
  const result = validateRequest(body ?? {}, services)
  if (!result.ok) throw validationError(result.errors)
  return result.value
}

requestsRouter.get('/', requireRole('technician'), (req, res) => {
  const users = readUsers()
  res.json(readRequests().map((record) => toResponse(record, users, req.user)))
})

// Маршрут /mine оголошено до /:id, інакше 'mine' сприймався б як номер заявки
requestsRouter.get('/mine', requireRole('customer'), (req, res) => {
  const users = readUsers()
  const mine = readRequests()
    .filter((record) => record.customerId === req.user.id)
    .sort(newestFirst)
  res.json(mine.map((record) => toResponse(record, users, req.user)))
})

requestsRouter.get('/:id', requireRole('technician'), (req, res) => {
  const record = readRequests().find((entry) => entry.id === req.params.id)
  if (!record) throw notFound()
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.post('/', requireRole('customer'), (req, res) => {
  // Хоча б одна послуга, усі id з каталогу, без повторів, бюджет не менший за суму цін
  const value = validatedInput(req.body)
  // Нове замовлення — лише на доступні послуги
  const unavailable = unavailableServices(value.serviceIds, services)
  if (unavailable.length > 0) {
    throw validationError({ serviceIds: `Тимчасово недоступні для замовлення: ${quotedNames(unavailable)}.` })
  }

  const record = updateRequests((data) => {
    const createdAt = new Date().toISOString()
    const created = {
      id: `req-${String(data.nextNumber).padStart(3, '0')}`,
      customerId: req.user.id, // власник — із сесії
      ...value,
      status: DEFAULT_STATUS,
      createdAt,
      review: null,
      // Л 10: перший запис історії — «Нова» з датою створення; майстра ще немає
      statusHistory: initialHistory(createdAt),
      technicianId: '',
    }
    data.nextNumber += 1
    data.requests.push(created)
    return created
  })
  res.status(201).json(toResponse(record, readUsers(), req.user))
})

requestsRouter.put('/:id', requireRole('technician'), (req, res) => {
  const value = validatedInput(req.body)
  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    // Змінюються лише поля форми; id, клієнт, статус, дата й відгук лишаються.
    // Старе поле serviceId прибираємо: тепер є serviceIds
    const { serviceId: _legacy, ...previous } = data.requests[index]
    data.requests[index] = { ...previous, ...value, id: previous.id, updatedAt: new Date().toISOString() }
    return data.requests[index]
  })
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.patch('/:id/status', requireRole('technician'), (req, res) => {
  const status = req.body?.status
  if (!isRequestStatus(status)) throw validationError({ status: 'Виберіть статус зі списку.' })
  // Л 9: «Потребує уточнення» — лише з поясненням (після видалення крайніх пробілів)
  const message = validateStatusMessage(status, req.body?.message)
  if (!message.ok) throw validationError({ message: message.error })

  // Статус і пояснення — одне оновлення запису: або збережено обидва, або нічого
  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    const now = new Date().toISOString()
    // Л 10: статус, запис в історії (якщо статус справді змінився) і пояснення — разом
    const next = { ...current, status, statusHistory: withStatusChange(current, status, now), updatedAt: now }
    if (message.value) {
      // Нове пояснення додається до тієї самої розмови; попереднє листування лишається
      next.messages = [...messagesOf(current), newMessage(req.user, message.value)]
    }
    data.requests[index] = next
    return next
  })
  res.json(toResponse(record, readUsers(), req.user))
})

// Л 10: «Взяти в роботу». Майстер — із сесії, а не з тіла запиту. Призначення
// перевіряється за актуальним записом у тій самій синхронній операції
// «прочитати → змінити → записати», тому з двох одночасних натискань
// зберігається перше, а друге отримує 409.
requestsRouter.post('/:id/assign', requireRole('technician'), (req, res) => {
  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    const assigned = technicianIdOf(current)
    if (assigned === req.user.id) return current // уже ваша заявка — нічого не змінюємо
    if (assigned) {
      throw new HttpError(409, {
        message: 'Цю заявку вже взяв інший майстер',
        request: toResponse(current, readUsers(), req.user),
      })
    }
    data.requests[index] = { ...current, technicianId: req.user.id, updatedAt: new Date().toISOString() }
    return data.requests[index]
  })
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.get('/:id/messages', requireRole('customer', 'technician'), (req, res) => {
  const record = readRequests().find((entry) => entry.id === req.params.id)
  if (!record) throw notFound()
  assertChatAccess(req.user, record)
  const users = readUsers()
  res.json({
    requestId: record.id,
    status: normalizeStatus(record.status),
    messages: messagesOf(record).map((message) => toMessageResponse(message, users, req.user.id)),
    lastReadId: readsOf(record)[req.user.id] ?? '',
  })
})

requestsRouter.post('/:id/messages', requireRole('customer', 'technician'), (req, res) => {
  const text = validateMessage(req.body?.text)
  if (!text.ok) throw validationError({ text: text.error })

  const message = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    assertChatAccess(req.user, current)
    const created = newMessage(req.user, text.value)
    // Решта полів заявки (статус, послуги, відгук) лишається без змін.
    // Власне повідомлення одразу вважається прочитаним автором.
    data.requests[index] = {
      ...current,
      messages: [...messagesOf(current), created],
      reads: { ...readsOf(current), [req.user.id]: created.id },
    }
    return created
  })
  res.status(201).json({ message: toMessageResponse(message, readUsers(), req.user.id) })
})

requestsRouter.post('/:id/read', requireRole('customer', 'technician'), (req, res) => {
  const messageId = req.body?.messageId
  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    assertChatAccess(req.user, current)
    const messages = messagesOf(current)
    if (!messages.some((message) => message.id === messageId)) {
      throw validationError({ messageId: 'Повідомлення не знайдено в цій розмові.' })
    }
    // Позначка окрема для кожного користувача й рухається лише вперед
    if (isLaterMessage(messages, messageId, readsOf(current)[req.user.id])) {
      data.requests[index] = { ...current, reads: { ...readsOf(current), [req.user.id]: messageId } }
    }
    return data.requests[index]
  })
  res.json({ chat: chatSummary(record, req.user) })
})

requestsRouter.post('/:id/review', requireRole('customer'), (req, res) => {
  const result = validateReview(req.body)
  if (!result.ok) throw validationError(result.errors)

  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    if (current.customerId !== req.user.id) {
      throw new HttpError(403, { message: 'Можна оцінити лише власну заявку.' })
    }
    if (normalizeStatus(current.status) !== 'paid') {
      throw new HttpError(422, { message: 'Оцінити ремонт можна після оплати.' })
    }
    if (current.review) {
      throw new HttpError(422, { message: 'Відгук до цієї заявки вже надіслано.' })
    }
    data.requests[index] = { ...current, review: { ...result.value, createdAt: new Date().toISOString() } }
    return data.requests[index]
  })
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.delete('/:id', requireRole('technician'), (req, res) => {
  updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    data.requests.splice(index, 1)
  })
  res.status(204).end()
})
