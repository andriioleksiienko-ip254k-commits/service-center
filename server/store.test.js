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

// Л 10: одноразове призначення майстрів наявним заявкам
test('без майстрів оновлення не позначається виконаним', () => {
  expect(store.migrateRequests()).toBeNull()
  expect(JSON.parse(fs.readFileSync(store.REQUESTS_FILE, 'utf8')).migrations).toBeUndefined()
})

test('непризначені заявки — по черзі фактичним майстрам; решта полів і наявні призначення лишаються', () => {
  store.updateUsers((users) => {
    users.push({ id: 'usr-c', name: 'Клієнт', role: 'customer' })
    users.push({ id: 'tech-a', name: 'Майстер А', role: 'technician' })
    users.push({ id: 'tech-b', name: 'Майстер Б', role: 'technician' })
  })
  store.updateRequests((data) => {
    data.requests = [
      { id: 'req-001', serviceIds: ['srv-001'], status: 'paid', createdAt: '2026-11-01T10:00:00.000Z',
        review: { rating: 5, comment: '', createdAt: '2026-11-03T10:00:00.000Z' },
        messages: [{ id: 'm1', authorId: 'tech-b', authorRole: 'technician', text: 'Готово', createdAt: '2026-11-02T10:00:00.000Z' }] },
      { id: 'req-002', serviceId: 'srv-003', technicianId: 'tech-b' },
      { id: 'req-003', serviceIds: ['srv-001'], status: 'in_progress' },
      { id: 'req-004', serviceIds: ['srv-001'], technicianId: '' },
    ]
  })
  expect(store.migrateRequests()).toEqual({ assigned: 3, technicians: 2 })
  const [r1, r2, r3, r4] = store.readRequests()
  expect([r1.technicianId, r2.technicianId, r3.technicianId, r4.technicianId]).toEqual(['tech-a', 'tech-b', 'tech-b', 'tech-a'])
  expect(r1).toMatchObject({ status: 'paid', review: { rating: 5 }, messages: [{ id: 'm1' }] })
  expect(r2.serviceId).toBe('srv-003')
  // Історія — лише з відомими датами
  expect(r1.statusHistory).toEqual([{ status: 'new', changedAt: '2026-11-01T10:00:00.000Z' }])
  expect(r3.statusHistory).toEqual([])
})

test('повторний запуск нічого не перепризначає; нові заявки лишаються без майстра', () => {
  store.updateRequests((data) => {
    data.requests.push({ id: 'req-005', serviceIds: ['srv-001'], technicianId: '' })
    data.requests[0].technicianId = 'tech-b' // збережене призначення після «Взяти в роботу»
  })
  expect(store.migrateRequests()).toBeNull()
  const records = store.readRequests()
  expect(records[0].technicianId).toBe('tech-b')
  expect(records.find((r) => r.id === 'req-005').technicianId).toBe('')
})
