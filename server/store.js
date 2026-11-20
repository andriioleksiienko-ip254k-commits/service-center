import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { requests as demoRequests } from '../src/data/requests.js'

// Л 7: спільне сховище FixIT Service — два JSON-файли на сервері.
//   server/data/users.json     [{ id, name, email, phone, role, passwordHash, createdAt }]
//   server/data/requests.json  { nextNumber, requests: [{ id, customerId, serviceIds, deviceType,
//                                brand, model, problem, maxCost, status, createdAt, review }] }
// Файли не лежать у public/ і не потрапляють у репозиторій (.gitignore).
// Якщо файлів немає, вони створюються під час першого запуску; наявні записи не змінюються.
//
// Кожне оновлення — одна послідовна операція «прочитати актуальні дані →
// змінити потрібний запис → записати файл» (updateUsers / updateRequests).
// Читання й запис синхронні: Node.js виконує їх по одній, тому зміна статусу
// однієї заявки не може стерти іншу заявку, створену приблизно в той самий час.
const dirname = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = process.env.DATA_DIR || path.join(dirname, 'data')
export const USERS_FILE = path.join(DATA_DIR, 'users.json')
export const REQUESTS_FILE = path.join(DATA_DIR, 'requests.json')
// Файл попередньої версії (Л 4): якщо він є, дані переносяться один раз
const LEGACY_DB_FILE = path.join(DATA_DIR, 'db.json')

// Помилка запису позначається окремо, щоб сервер відповів зрозумілим повідомленням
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

// Спершу тимчасовий файл, після успішного запису — заміна основного.
// Якщо запис перервався, основний файл лишається цілим.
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
      // тимчасового файлу могло й не бути
    }
    throw new StoreWriteError(error)
  }
}

// Підготовка файлів під час запуску сервера
export function initStore() {
  if (fs.existsSync(USERS_FILE) && fs.existsSync(REQUESTS_FILE)) return

  let users = []
  let requestsData = {
    // Демонстраційні заявки у старому форматі (одне поле serviceId, без статусу),
    // щоб перевірити читання старих записів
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

// change(users) змінює масив на місці й повертає результат операції
export function updateUsers(change) {
  const users = readUsers()
  const result = change(users)
  writeJson(USERS_FILE, users)
  return result
}

// change(data) отримує { nextNumber, requests } і змінює їх на місці
export function updateRequests(change) {
  const data = readJson(REQUESTS_FILE)
  const result = change(data)
  writeJson(REQUESTS_FILE, data)
  return result
}

// Дані користувача, які потрібні інтерфейсу (без хешу пароля)
export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone ?? '', role: user.role }
}
