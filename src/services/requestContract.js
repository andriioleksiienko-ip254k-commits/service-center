import { services } from '../data/services.js'
import { serviceIdsOf, validateRequest } from '../domain/requestValidation.js'
import { normalizeStatus } from '../data/requestStatuses.js'
import { normalizeReview } from '../domain/reviewValidation.js'
import { ServiceError } from './ServiceError.js'
import { statusHistoryOf, technicianIdOf } from '../domain/statusHistory.js'

export const REQUEST_SERVICE_METHODS = [
  'getAll', 'getById', 'create', 'update', 'delete', 'updateStatus', 'getMine', 'addReview',
  'assign', 'getTechnicians',
]

export function toRequestInput(input) {
  const result = validateRequest(input ?? {}, services)
  if (!result.ok) {
    throw new ServiceError('Перевірте поля заявки.', {
      code: 'VALIDATION',
      errors: result.errors,
    })
  }
  return result.value
}

function normalizeChat(value) {
  const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0)
  return {
    total: count(value?.total),
    unread: count(value?.unread),
    lastUnreadAt: typeof value?.lastUnreadAt === 'string' ? value.lastUnreadAt : '',
    lastUnreadText: typeof value?.lastUnreadText === 'string' ? value.lastUnreadText : '',
  }
}

export function toRequest(value) {
  const serviceIds = serviceIdsOf(value)
  const valid = value !== null
    && typeof value === 'object'
    && typeof value.id === 'string'
    && value.id.length > 0
    && serviceIds.length > 0
    && serviceIds.every((id) => typeof id === 'string')
    && typeof value.deviceType === 'string'
    && typeof value.brand === 'string'
    && typeof value.model === 'string'
    && typeof value.problem === 'string'
    && Number.isInteger(value.maxCost)

  if (!valid) {
    throw new ServiceError('Джерело повернуло некоректний запис заявки.', {
      code: 'BAD_DATA',
    })
  }

  return {
    id: value.id,
    serviceIds: [...serviceIds],
    deviceType: value.deviceType,
    brand: value.brand,
    model: value.model,
    problem: value.problem,
    maxCost: value.maxCost,
    customerName: typeof value.customerName === 'string' ? value.customerName : '',
    customerEmail: typeof value.customerEmail === 'string' ? value.customerEmail : '',
    customerPhone: typeof value.customerPhone === 'string' ? value.customerPhone : '',
    status: normalizeStatus(value.status),
    customerId: typeof value.customerId === 'string' ? value.customerId : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    review: normalizeReview(value.review),
    chat: normalizeChat(value.chat),
    statusHistory: statusHistoryOf(value),
    technicianId: technicianIdOf(value),
    technicianName: typeof value.technicianName === 'string' ? value.technicianName : '',
  }
}

export function toTechnicianList(value) {
  if (!Array.isArray(value)) {
    throw new ServiceError('Джерело повернуло некоректний список майстрів.', { code: 'BAD_DATA' })
  }
  return value
    .filter((entry) => entry && typeof entry.id === 'string' && entry.id && typeof entry.name === 'string')
    .map((entry) => ({ id: entry.id, name: entry.name }))
}

export function toRequestList(value) {
  if (!Array.isArray(value)) {
    throw new ServiceError('Джерело повернуло некоректний список.', {
      code: 'BAD_DATA',
    })
  }
  const records = value.map(toRequest)
  if (new Set(records.map((record) => record.id)).size !== records.length) {
    throw new ServiceError('Джерело повернуло повторні ідентифікатори.', {
      code: 'BAD_DATA',
    })
  }
  return records
}

export function assertRequestService(service, name) {
  const missing = REQUEST_SERVICE_METHODS
    .filter((method) => typeof service?.[method] !== 'function')
  if (missing.length > 0) {
    throw new Error(`Request service "${name}" does not implement: ${missing.join(', ')}`)
  }
  return service
}
