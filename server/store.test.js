// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, expect, test } from 'vitest'

// Л 8: сховище JSON на тимчасовій папці (справжні server/data не чіпаємо)
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fixit-store-'))
process.env.DATA_DIR = dataDir
let store

beforeAll(async () => {
  store = await import('./store.js')
  store.initStore()
})

test('перший запуск створює обидва файли з демонстраційними заявками', () => {
  expect(fs.existsSync(path.join(dataDir, 'users.json'))).toBe(true)
  expect(store.readRequests().length).toBeGreaterThan(0)
})

test('послідовні оновлення не стирають одне одного', () => {
  const created = store.updateRequests((data) => {
    const record = { id: `req-${data.nextNumber}`, serviceIds: ['srv-001'], status: 'new' }
    data.nextNumber += 1
    data.requests.push(record)
    return record
  })
  store.updateRequests((data) => {
    data.requests.find((r) => r.id === 'req-001').status = 'paid'
  })
  const all = store.readRequests()
  expect(all.find((r) => r.id === created.id)).toBeDefined()
  expect(all.find((r) => r.id === 'req-001').status).toBe('paid')
})

test('збій запису: основний файл лишається цілим, тимчасовий прибирається', () => {
  const before = fs.readFileSync(store.REQUESTS_FILE, 'utf8')
  fs.mkdirSync(`${store.REQUESTS_FILE}.tmp`) // запис у тимчасовий файл неможливий
  expect(() => store.updateRequests((data) => { data.requests = [] }))
    .toThrow(expect.objectContaining({ code: 'STORE_WRITE' }))
  fs.rmdirSync(`${store.REQUESTS_FILE}.tmp`)
  expect(fs.readFileSync(store.REQUESTS_FILE, 'utf8')).toBe(before)
})

test('помилка всередині зміни зупиняє операцію до запису', () => {
  const before = fs.readFileSync(store.USERS_FILE, 'utf8')
  expect(() => store.updateUsers((users) => {
    users.push({ id: 'x' })
    throw new Error('зайнята пошта')
  })).toThrow('зайнята пошта')
  expect(fs.readFileSync(store.USERS_FILE, 'utf8')).toBe(before)
})
