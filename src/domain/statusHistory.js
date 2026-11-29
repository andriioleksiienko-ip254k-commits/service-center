import { DEFAULT_STATUS, isRequestStatus, normalizeStatus } from '../data/requestStatuses.js'

function isValidDate(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(new Date(value).getTime())
}

function isEntry(entry) {
  return entry !== null
    && typeof entry === 'object'
    && isRequestStatus(entry.status)
    && isValidDate(entry.changedAt)
}

export function statusHistoryOf(record) {
  if (Array.isArray(record?.statusHistory)) {
    return record.statusHistory
      .filter(isEntry)
      .map((entry) => ({ status: entry.status, changedAt: entry.changedAt }))
  }
  return isValidDate(record?.createdAt) ? [{ status: DEFAULT_STATUS, changedAt: record.createdAt }] : []
}

export function initialHistory(createdAt) {
  return [{ status: DEFAULT_STATUS, changedAt: createdAt }]
}

export function withStatusChange(record, status, changedAt) {
  const history = statusHistoryOf(record)
  if (normalizeStatus(record?.status) === status) return history
  return [...history, { status, changedAt }]
}

export function technicianIdOf(record) {
  return typeof record?.technicianId === 'string' ? record.technicianId : ''
}

export const TECHNICIAN_FILTER_DEFAULT = 'all'

export function readTechnicianFilter(value, technicians) {
  if (value === 'mine' || value === 'none') return value
  if (typeof value === 'string' && value !== '' && value !== TECHNICIAN_FILTER_DEFAULT) {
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
