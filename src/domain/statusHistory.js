import { DEFAULT_STATUS, isRequestStatus, normalizeStatus } from '../data/requestStatuses.js'

// Л 10: історія статусів заявки — спільні правила для браузера й сервера.
//   statusHistory: [{ status, changedAt }]  status — код із requestStatuses.js,
//                                           changedAt — ISO-дата, яку визначає сервер.
// Записи йдуть від найдавнішого до найновішого (у порядку додавання).

function isValidDate(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(new Date(value).getTime())
}

function isEntry(entry) {
  return entry !== null
    && typeof entry === 'object'
    && isRequestStatus(entry.status)
    && isValidDate(entry.changedAt)
}

// Історія запису. Для старої заявки без statusHistory підставляємо лише відомі дати:
// якщо є дата створення — запис «Нова» з цією датою; інакше історія порожня
// (поточний статус видно на шкалі, історія доповнюється з наступної зміни).
export function statusHistoryOf(record) {
  if (Array.isArray(record?.statusHistory)) {
    return record.statusHistory
      .filter(isEntry)
      .map((entry) => ({ status: entry.status, changedAt: entry.changedAt }))
  }
  return isValidDate(record?.createdAt) ? [{ status: DEFAULT_STATUS, changedAt: record.createdAt }] : []
}

// Перший запис нової заявки
export function initialHistory(createdAt) {
  return [{ status: DEFAULT_STATUS, changedAt: createdAt }]
}

// Нова історія після вибору статусу. Той самий статус історію не доповнює;
// повторні переходи між різними статусами додаються кожен окремо.
export function withStatusChange(record, status, changedAt) {
  const history = statusHistoryOf(record)
  if (normalizeStatus(record?.status) === status) return history
  return [...history, { status, changedAt }]
}

// Л 10: відповідальний майстер. '' — заявку ще ніхто не взяв.
export function technicianIdOf(record) {
  return typeof record?.technicianId === 'string' ? record.technicianId : ''
}

// Фільтр «Майстер»: all — усі заявки; mine — призначені поточному майстру;
// none — без майстра; інакше — id конкретного майстра.
export const TECHNICIAN_FILTER_DEFAULT = 'all'

export function readTechnicianFilter(value, technicians) {
  if (value === 'mine' || value === 'none') return value
  if (typeof value === 'string' && value !== '' && value !== TECHNICIAN_FILTER_DEFAULT) {
    // Поки список майстрів не завантажено, значення з адреси не відкидаємо
    if (!technicians || technicians.some((technician) => technician.id === value)) return value
  }
  return TECHNICIAN_FILTER_DEFAULT
}

export function matchesTechnician(record, filter, currentUserId) {
  const assigned = technicianIdOf(record)
  if (filter === TECHNICIAN_FILTER_DEFAULT) return true
  if (filter === 'none') return assigned === ''
  if (filter === 'mine') return assigned !== '' && assigned === currentUserId
  return assigned === filter
}

// Одноразове оновлення наявних заявок: непризначеним по черзі даємо майстрів
// (у порядку списку technicianIds). Наявні призначення й решта полів не змінюються.
// Повертає кількість призначених заявок.
export function assignRoundRobin(records, technicianIds) {
  if (technicianIds.length === 0) return 0
  let next = 0
  let assigned = 0
  for (const record of records) {
    if (technicianIdOf(record)) continue
    record.technicianId = technicianIds[next % technicianIds.length]
    next += 1
    assigned += 1
  }
  return assigned
}
