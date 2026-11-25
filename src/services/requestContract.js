import { services } from '../data/services.js'
import { serviceIdsOf, validateRequest } from '../domain/requestValidation.js'
import { normalizeStatus } from '../data/requestStatuses.js'
import { normalizeReview } from '../domain/reviewValidation.js'
import { ServiceError } from './ServiceError.js'
import { statusHistoryOf, technicianIdOf } from '../domain/statusHistory.js'

/*
 * Л 3.2: контракт сервісу заявок на ремонт. Його реалізують
 * mockRequestService і createApiRequestService, перевіряє assertRequestService.
 *
 * Request (запис джерела) = {
 *   id: string,            // визначає джерело: 'req-' + номер із 3+ цифр
 *   serviceIds: string[],  // Л 4: одна заявка, кілька послуг для одного пристрою
 *   deviceType: string, brand: string,
 *   model: string,         // '' якщо невідома
 *   problem: string,
 *   maxCost: number,       // ціле, грн
 *   customerName, customerEmail: string  // '' для демонстраційних записів
 *   status: string         // Л 5: код із src/data/requestStatuses.js
 *   customerId: string     // Л 6: id клієнта-власника ('' для старих записів)
 *   createdAt: string      // Л 6: ISO-дата створення ('' для старих записів)
 *   review: null | { rating: 1–5, comment, createdAt }  // Л 6: один відгук після оплати
 *   chat: { total, unread, lastUnreadAt, lastUnreadText }  // Л 9: підсумок чату для поточного користувача
 *   statusHistory: [{ status, changedAt }]  // Л 10: від найдавнішого; [] — дат ще немає
 *   technicianId: string, technicianName: string  // Л 10: відповідальний майстер ('' — не призначено)
 * }
 * Старий запис із одним serviceId читається як заявка з однією послугою,
 * запис без status (або з невідомим кодом) — як заявка зі статусом 'new'.
 * RequestInput (команда запису) = ті самі поля без id; перевіряється validateRequest.
 *
 * getAll({ signal })      -> Promise<Request[]>        ([] для порожньої колекції)
 * getById(id, { signal }) -> Promise<Request>          NOT_FOUND, якщо запису немає
 * create(input)           -> Promise<Request>          повний збережений запис із новим id
 * update(id, input)       -> Promise<Request>          повний запис із тим самим id; NOT_FOUND
 * delete(id)              -> Promise<undefined>        після підтвердження; NOT_FOUND
 * updateStatus(id, status, message) -> Promise<Request> Л 5: лише статус, решта полів без змін;
 *                          Л 9: message — пояснення (обов'язкове для 'needs_clarification' на сервері)
 * getMine({ signal })     -> Promise<Request[]>        Л 6: заявки активного клієнта, новіші першими
 * addReview(id, input)    -> Promise<Request>          Л 6: власник, статус paid, відгуку ще немає
 * assign(id)              -> Promise<Request>          Л 10: «Взяти в роботу» — майстер із сесії;
 *                          CONFLICT (+record з актуальним майстром), якщо заявку вже взяв інший
 * getTechnicians({ signal }) -> Promise<{ id, name }[]> Л 10: акаунти майстрів для фільтра
 * create() завжди ставить status 'new'; update() статус не змінює.
 *
 * Відмова: Promise відхиляється ServiceError з code:
 *   VALIDATION (+errors за полями), NOT_FOUND, BAD_DATA, MOCK_FAILURE,
 *   STORAGE_READ, STORAGE_WRITE, NETWORK, HTTP (+status), CONFIG, CONFLICT.
 * Скасування читання відхиляє Promise з DOMException name='AbortError'.
 */
export const REQUEST_SERVICE_METHODS = [
  'getAll', 'getById', 'create', 'update', 'delete', 'updateStatus', 'getMine', 'addReview',
  'assign', 'getTechnicians',
]

// Команда запису: ті самі правила, що й у формі; лишаються тільки дозволені поля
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

// Мінімальна перевірка структури прочитаного запису й створення окремого об'єкта.
// Посилання на каталог тут не перевіряється: історичний запис може посилатися
// на вилучену послугу (як req-003), інтерфейс показує це окремо.
// Л 9: підсумок чату; відсутній (старий сервер, режим mock) — порожня розмова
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
    // Л 6: поля власника, дати й відгуку зберігаються під час будь-якого читання/запису
    customerId: typeof value.customerId === 'string' ? value.customerId : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    review: normalizeReview(value.review),
    chat: normalizeChat(value.chat),
    // Л 10: некоректні записи історії відкидаються; стара заявка — лише відомі дати
    statusHistory: statusHistoryOf(value),
    technicianId: technicianIdOf(value),
    technicianName: typeof value.technicianName === 'string' ? value.technicianName : '',
  }
}

// Л 10: список майстрів для фільтра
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

// Обрана реалізація має містити всі п'ять методів контракту
export function assertRequestService(service, name) {
  const missing = REQUEST_SERVICE_METHODS
    .filter((method) => typeof service?.[method] !== 'function')
  if (missing.length > 0) {
    throw new Error(`Request service "${name}" does not implement: ${missing.join(', ')}`)
  }
  return service
}
