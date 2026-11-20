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

// Заявки на ремонт (server/data/requests.json).
//   GET    /api/requests             майстер -> 200 [усі заявки]
//   GET    /api/requests/mine        клієнт  -> 200 [власні заявки, новіші першими]
//   GET    /api/requests/:id         майстер -> 200 заявка | 404
//   POST   /api/requests             клієнт  -> 201 нова заявка | 422 { errors }
//   PUT    /api/requests/:id         майстер -> 200 заявка | 404 | 422 (статус і відгук не змінюються)
//   PATCH  /api/requests/:id/status  майстер -> 200 заявка | 404 | 422
//   POST   /api/requests/:id/review  клієнт  -> 200 заявка з відгуком | 403 | 404 | 422
//   DELETE /api/requests/:id         майстер -> 204 | 404
// Без сесії — 401, з іншою роллю — 403 (requireRole). Власника заявки
// визначає сесія (req.user.id), а не дані з браузера.
export const requestsRouter = Router()

// Відповідь для React: старий запис { serviceId } стає { serviceIds: [..] },
// відсутній статус — 'new'. Ім'я, пошту й телефон клієнта беремо з його акаунта.
function toResponse(record, users) {
  const { serviceId: _legacy, ...rest } = record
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
  res.json(readRequests().map((record) => toResponse(record, users)))
})

// Маршрут /mine оголошено до /:id, інакше 'mine' сприймався б як номер заявки
requestsRouter.get('/mine', requireRole('customer'), (req, res) => {
  const users = readUsers()
  const mine = readRequests()
    .filter((record) => record.customerId === req.user.id)
    .sort(newestFirst)
  res.json(mine.map((record) => toResponse(record, users)))
})

requestsRouter.get('/:id', requireRole('technician'), (req, res) => {
  const record = readRequests().find((entry) => entry.id === req.params.id)
  if (!record) throw notFound()
  res.json(toResponse(record, readUsers()))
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
    const created = {
      id: `req-${String(data.nextNumber).padStart(3, '0')}`,
      customerId: req.user.id, // власник — із сесії
      ...value,
      status: DEFAULT_STATUS,
      createdAt: new Date().toISOString(),
      review: null,
    }
    data.nextNumber += 1
    data.requests.push(created)
    return created
  })
  res.status(201).json(toResponse(record, readUsers()))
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
  res.json(toResponse(record, readUsers()))
})

requestsRouter.patch('/:id/status', requireRole('technician'), (req, res) => {
  const status = req.body?.status
  if (!isRequestStatus(status)) throw validationError({ status: 'Виберіть статус зі списку.' })

  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    data.requests[index] = { ...data.requests[index], status, updatedAt: new Date().toISOString() }
    return data.requests[index]
  })
  res.json(toResponse(record, readUsers()))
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
  res.json(toResponse(record, readUsers()))
})

requestsRouter.delete('/:id', requireRole('technician'), (req, res) => {
  updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    data.requests.splice(index, 1)
  })
  res.status(204).end()
})
