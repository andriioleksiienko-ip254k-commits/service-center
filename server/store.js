import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { requests as demoRequests } from '../src/data/requests.js'
import { assignRoundRobin, statusHistoryOf } from '../src/domain/statusHistory.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = process.env.DATA_DIR || path.join(dirname, 'data')
export const USERS_FILE = path.join(DATA_DIR, 'users.json')
export const REQUESTS_FILE = path.join(DATA_DIR, 'requests.json')
const LEGACY_DB_FILE = path.join(DATA_DIR, 'db.json')

export class StoreWriteError extends Error {
  constructor(cause) {
    super('Не вдалося записати дані у файл.')
    this.code = 'STORE_WRITE'
    this.cause = cause
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function writeJson(file, data) {
  const tempFile = `${file}.tmp`
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(tempFile, `${JSON.stringify(data, null, 2)}\n`)
    fs.renameSync(tempFile, file)
  } catch (error) {
    try {
      fs.rmSync(tempFile, { force: true })
    } catch {
    }
    throw new StoreWriteError(error)
  }
}

export function initStore() {
  if (fs.existsSync(USERS_FILE) && fs.existsSync(REQUESTS_FILE)) return

  let users = []
  let requestsData = {
    nextNumber: demoRequests.length + 1,
    requests: demoRequests.map((record) => ({ ...record })),
  }
  if (fs.existsSync(LEGACY_DB_FILE)) {
    const legacy = readJson(LEGACY_DB_FILE)
    users = legacy.users ?? []
    requestsData = { nextNumber: legacy.nextRequestNumber ?? 1, requests: legacy.requests ?? [] }
    console.log('[store] Дані перенесено з server/data/db.json')
  }
  if (!fs.existsSync(USERS_FILE)) writeJson(USERS_FILE, users)
  if (!fs.existsSync(REQUESTS_FILE)) writeJson(REQUESTS_FILE, requestsData)
}

export function readUsers() {
  return readJson(USERS_FILE)
}

export function readRequests() {
  return readJson(REQUESTS_FILE).requests
}

export function updateUsers(change) {
  const users = readUsers()
  const result = change(users)
  writeJson(USERS_FILE, users)
  return result
}

export function updateRequests(change) {
  const data = readJson(REQUESTS_FILE)
  const result = change(data)
  writeJson(REQUESTS_FILE, data)
  return result
}

export const TECHNICIAN_MIGRATION = 'assign-technicians-v1'

export function migrateRequests() {
  const technicianIds = readUsers()
    .filter((user) => user.role === 'technician')
    .map((user) => user.id)
  const data = readJson(REQUESTS_FILE)
  const done = Array.isArray(data.migrations) ? data.migrations : []
  if (done.includes(TECHNICIAN_MIGRATION)) return null
  if (technicianIds.length === 0) {
    console.warn('[store] Немає акаунтів майстрів: наявні заявки поки без призначення.')
    return null
  }

  return updateRequests((current) => {
    const assigned = assignRoundRobin(current.requests, technicianIds)
    for (const record of current.requests) {
      if (!Array.isArray(record.statusHistory)) record.statusHistory = statusHistoryOf(record)
    }
    current.migrations = [...(Array.isArray(current.migrations) ? current.migrations : []), TECHNICIAN_MIGRATION]
    console.log(`[store] Наявним заявкам призначено майстрів: ${assigned} (майстрів: ${technicianIds.length}).`)
    return { assigned, technicians: technicianIds.length }
  })
}

export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone ?? '', role: user.role }
}
