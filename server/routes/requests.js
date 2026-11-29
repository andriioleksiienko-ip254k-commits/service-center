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

export const requestsRouter = Router()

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

function assertChatAccess(user, record) {
  if (user.role === 'technician') return
  if (user.role === 'customer' && record.customerId === user.id) return
  throw new HttpError(403, { message: 'Ця розмова вам недоступна.' })
}

function newMessage(author, text) {
  return {
    id: `msg-${crypto.randomUUID()}`,
    authorId: author.id,
    authorRole: author.role,
    text,
    createdAt: new Date().toISOString(),
  }
}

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

function findIndexOrThrow(data, id) {
  const index = data.requests.findIndex((record) => record.id === id)
  if (index === -1) throw notFound()
  return index
}

function validatedInput(body) {
  const result = validateRequest(body ?? {}, services)
  if (!result.ok) throw validationError(result.errors)
  return result.value
}

requestsRouter.get('/', requireRole('technician'), (req, res) => {
  const users = readUsers()
  res.json(readRequests().map((record) => toResponse(record, users, req.user)))
})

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
  const value = validatedInput(req.body)
  const unavailable = unavailableServices(value.serviceIds, services)
  if (unavailable.length > 0) {
    throw validationError({ serviceIds: `Тимчасово недоступні для замовлення: ${quotedNames(unavailable)}.` })
  }

  const record = updateRequests((data) => {
    const createdAt = new Date().toISOString()
    const created = {
      id: `req-${String(data.nextNumber).padStart(3, '0')}`,
      customerId: req.user.id,
      ...value,
      status: DEFAULT_STATUS,
      createdAt,
      review: null,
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
    const { serviceId: _legacy, ...previous } = data.requests[index]
    data.requests[index] = { ...previous, ...value, id: previous.id, updatedAt: new Date().toISOString() }
    return data.requests[index]
  })
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.patch('/:id/status', requireRole('technician'), (req, res) => {
  const status = req.body?.status
  if (!isRequestStatus(status)) throw validationError({ status: 'Виберіть статус зі списку.' })
  const message = validateStatusMessage(status, req.body?.message)
  if (!message.ok) throw validationError({ message: message.error })

  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    const now = new Date().toISOString()
    const next = { ...current, status, statusHistory: withStatusChange(current, status, now), updatedAt: now }
    if (message.value) {
      next.messages = [...messagesOf(current), newMessage(req.user, message.value)]
    }
    data.requests[index] = next
    return next
  })
  res.json(toResponse(record, readUsers(), req.user))
})

requestsRouter.post('/:id/assign', requireRole('technician'), (req, res) => {
  const record = updateRequests((data) => {
    const index = findIndexOrThrow(data, req.params.id)
    const current = data.requests[index]
    const assigned = technicianIdOf(current)
    if (assigned === req.user.id) return current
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
