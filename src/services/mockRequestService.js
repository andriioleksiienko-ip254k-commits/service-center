import { requests as initialRequests } from '../data/requests.js'
import { ServiceError } from './ServiceError.js'
import { toRequestInput, toRequestList } from './requestContract.js'
import { getSessionUser, readUsers } from './localAuthService.js'
import { validateReview } from '../domain/reviewValidation.js'
import { quotedNames, unavailableServices } from '../domain/serviceFilters.js'
import { newestFirst } from '../domain/requestFilters.js'
import { DEFAULT_STATUS, isRequestStatus } from '../data/requestStatuses.js'
import { initialHistory, technicianIdOf, withStatusChange } from '../domain/statusHistory.js'
import { services } from '../data/services.js'

// Л 3.2: mock-адаптер контракту заявок. Джерело: localStorage цього браузера
// (окремий ключ). Початкові записи Л 3.1 використовуються лише коли ключ відсутній;
// збережений порожній список лишається порожнім.
// Л 4.1: стандартний режим. Ролі перевіряються так само, як на сервері:
// читати, змінювати й видаляти — майстер, створювати — клієнт (сесія з localAuthService).
// Старі записи з одним serviceId читаються як заявки з масивом serviceIds.
// Л 6: заявка прив'язана до клієнта (customerId) і має дату створення;
// клієнт читає лише власні заявки (getMine) і може залишити один відгук після оплати.
export const MOCK_STORAGE_KEY = 'fixit-service.requests.v1'
export const MOCK_DELAY_MS = 600

const failures = new Set()

// Одноразова навчальна відмова: наступний виклик операції завершиться
// ServiceError MOCK_FAILURE до читання або зміни сховища.
export function failNextMockRequest(operation) {
  failures.add(operation)
}

function pause(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, MOCK_DELAY_MS)

    function abort() {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      reject(new DOMException('Aborted', 'AbortError'))
    }

    signal?.addEventListener('abort', abort, { once: true })
  })
}

async function before(operation, signal) {
  await pause(signal)
  if (failures.delete(operation)) {
    throw new ServiceError('Навчальна відмова сервісу. Повторіть дію.', {
      code: 'MOCK_FAILURE',
    })
  }
}

function numberOf(id) {
  const match = /^req-(\d+)$/.exec(id)
  return match ? Number(match[1]) : 0
}

// Сховище: { nextNumber, records }. Лічильник зберігається, тому номер
// видаленої заявки повторно не видається навіть після перезавантаження.
function read() {
  let stored
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY)
    stored = raw === null ? null : JSON.parse(raw)
  } catch {
    throw new ServiceError('Не вдалося прочитати локальні дані.', {
      code: 'STORAGE_READ',
    })
  }

  const source = stored ?? { records: initialRequests }
  if (source === null || typeof source !== 'object') {
    throw new ServiceError('Локальні дані заявок пошкоджено.', { code: 'BAD_DATA' })
  }
  const records = toRequestList(source.records)
  const minimal = records.reduce((max, record) => Math.max(max, numberOf(record.id)), 0) + 1
  const nextNumber = Number.isInteger(source.nextNumber) && source.nextNumber >= minimal
    ? source.nextNumber
    : minimal
  return { nextNumber, records }
}

function write(state) {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(state))
  } catch {
    throw new ServiceError('Не вдалося зберегти локальні дані.', {
      code: 'STORAGE_WRITE',
    })
  }
}

// Та сама відповідь, що й у сервера: 401 — не увійшли, 403 — інша роль
function requireRole(role) {
  const user = getSessionUser()
  if (!user) {
    throw new ServiceError('Увійдіть, щоб продовжити.', { code: 'HTTP', status: 401 })
  }
  if (user.role !== role) {
    throw new ServiceError('Ця дія недоступна для вашої ролі.', { code: 'HTTP', status: 403 })
  }
  return user
}

// Л 6: ім'я й пошта клієнта — з актуального акаунта (клієнт міг змінити їх у профілі);
// для старих записів без власника лишаються збережені значення
// Л 10: ім'я відповідального майстра — з його акаунта
function withCustomer(record, users) {
  const user = users.find((entry) => entry.id === record.customerId)
  const technician = users.find((entry) => entry.id === technicianIdOf(record) && entry.role === 'technician')
  const withTechnician = { ...record, technicianName: technician?.name ?? '' }
  return user ? { ...withTechnician, customerName: user.name, customerEmail: user.email } : withTechnician
}

function findRecord(records, id) {
  const record = records.find((entry) => entry.id === id)
  if (!record) {
    throw new ServiceError('Заявку не знайдено.', { code: 'NOT_FOUND' })
  }
  return record
}

// Між read() і write() немає await: операція не працює зі старим знімком
// після штучної затримки.
export const mockRequestService = {
  async getAll({ signal } = {}) {
    await before('getAll', signal)
    requireRole('technician')
    const users = readUsers()
    return read().records.map((record) => withCustomer(record, users))
  },

  async getById(id, { signal } = {}) {
    await before('getById', signal)
    requireRole('technician')
    return withCustomer({ ...findRecord(read().records, id) }, readUsers())
  },

  async create(input) {
    const value = toRequestInput(input)
    await before('create')
    const customer = requireRole('customer')
    // Л 5: нове замовлення лише на доступні послуги (стара заявка може містити й недоступні)
    const unavailable = unavailableServices(value.serviceIds, services)
    if (unavailable.length > 0) {
      const names = quotedNames(unavailable)
      throw new ServiceError(`Тимчасово недоступні для замовлення: ${names}. Приберіть їх із заявки.`, {
        code: 'VALIDATION',
        errors: { serviceIds: `Тимчасово недоступні для замовлення: ${names}.` },
      })
    }
    const { nextNumber, records } = read()
    // Ім'я й пошту клієнта зберігаємо в заявці, щоб майстер знав, з ким зв'язатися
    const createdAt = new Date().toISOString()
    const record = {
      id: `req-${String(nextNumber).padStart(3, '0')}`,
      ...value,
      customerId: customer.id, // власник заявки
      customerName: customer.name,
      customerEmail: customer.email,
      status: DEFAULT_STATUS, // кожна нова заявка — «Нова»
      createdAt,
      statusHistory: initialHistory(createdAt), // Л 10
      technicianId: '',
    }
    write({ nextNumber: nextNumber + 1, records: [...records, record] })
    return { ...record }
  },

  async update(id, input) {
    const value = toRequestInput(input)
    await before('update')
    requireRole('technician')
    const { nextNumber, records } = read()
    const previous = findRecord(records, id)
    // Дані клієнта, статус, дата й відгук не змінюються під час звичайного редагування
    const record = { ...previous, ...value, id }
    write({
      nextNumber,
      records: records.map((entry) => (entry.id === id ? record : entry)),
    })
    return withCustomer({ ...record }, readUsers())
  },

  // Л 5: змінюється лише статус; послуги, пристрій, опис і бюджет лишаються
  async updateStatus(id, status) {
    if (!isRequestStatus(status)) {
      throw new ServiceError('Невідомий статус заявки.', {
        code: 'VALIDATION',
        errors: { status: 'Виберіть статус зі списку.' },
      })
    }
    await before('update')
    requireRole('technician')
    const { nextNumber, records } = read()
    const previous = findRecord(records, id)
    // Л 10: запис в історії — лише коли статус справді змінився
    const record = { ...previous, status, statusHistory: withStatusChange(previous, status, new Date().toISOString()) }
    write({
      nextNumber,
      records: records.map((entry) => (entry.id === id ? record : entry)),
    })
    return withCustomer({ ...record }, readUsers())
  },

  // Л 6: заявки активного клієнта (customerId збігається з id у сесії), новіші першими
  async getMine({ signal } = {}) {
    await before('getMine', signal)
    const customer = requireRole('customer')
    const users = readUsers()
    return read().records
      .filter((record) => record.customerId === customer.id)
      .sort(newestFirst)
      .map((record) => withCustomer(record, users))
  },

  // Л 10: «Взяти в роботу» — майстер із сесії; уже взяту іншим заявку не перепризначаємо
  async assign(id) {
    await before('assign')
    const technician = requireRole('technician')
    const { nextNumber, records } = read()
    const previous = findRecord(records, id)
    const users = readUsers()
    const assigned = technicianIdOf(previous)
    if (assigned === technician.id) return withCustomer({ ...previous }, users)
    if (assigned) {
      throw new ServiceError('Цю заявку вже взяв інший майстер', {
        code: 'CONFLICT',
        status: 409,
        record: withCustomer({ ...previous }, users),
      })
    }
    const record = { ...previous, technicianId: technician.id }
    write({ nextNumber, records: records.map((entry) => (entry.id === id ? record : entry)) })
    return withCustomer({ ...record }, users)
  },

  async getTechnicians({ signal } = {}) {
    await before('getTechnicians', signal)
    requireRole('technician')
    return readUsers()
      .filter((user) => user.role === 'technician')
      .map((user) => ({ id: user.id, name: user.name }))
  },

  // Л 6: один відгук на заявку — лише власник, лише після оплати
  async addReview(id, input) {
    const result = validateReview(input)
    if (!result.ok) {
      throw new ServiceError('Перевірте оцінку й відгук.', { code: 'VALIDATION', errors: result.errors })
    }
    await before('addReview')
    const customer = requireRole('customer')
    const { nextNumber, records } = read()
    const previous = findRecord(records, id)
    if (previous.customerId !== customer.id) {
      throw new ServiceError('Можна оцінити лише власну заявку.', { code: 'HTTP', status: 403 })
    }
    if (previous.status !== 'paid') {
      throw new ServiceError('Оцінити ремонт можна після оплати.', { code: 'VALIDATION' })
    }
    if (previous.review) {
      throw new ServiceError('Відгук до цієї заявки вже надіслано.', { code: 'VALIDATION' })
    }
    const record = { ...previous, review: { ...result.value, createdAt: new Date().toISOString() } }
    write({
      nextNumber,
      records: records.map((entry) => (entry.id === id ? record : entry)),
    })
    return withCustomer({ ...record }, readUsers())
  },

  async delete(id) {
    await before('delete')
    requireRole('technician')
    const { nextNumber, records } = read()
    findRecord(records, id)
    write({ nextNumber, records: records.filter((entry) => entry.id !== id) })
  },
}
