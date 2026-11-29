import { describe, expect, test } from 'vitest'
import { filterRequests, readRequestParams } from '../../src/domain/requestFilters.js'

const items = [
  { id: 'a', name: 'Батарея' },
  { id: 'b', name: 'Чищення' },
]
const requests = [
  { id: 'req-001', serviceIds: ['b'], deviceType: 'ПК', brand: 'HP', model: '', problem: 'Шум', maxCost: 900, review: { rating: 4 } },
  { id: 'req-002', serviceIds: ['a', 'b'], deviceType: 'Ноутбук', brand: 'Dell', model: '', problem: 'Батарея', maxCost: 1500, review: null },
  { id: 'req-003', serviceIds: ['b'], deviceType: 'Ноутбук', brand: 'Asus', model: '', problem: 'Перегрів', maxCost: 700, review: { rating: 2 } },
  { id: 'req-004', serviceIds: ['zzz'], deviceType: 'ПК', brand: 'Acer', model: '', problem: 'Старий запис', maxCost: 800, review: { rating: 4 } },
]
const run = (raw) => filterRequests(requests, items, readRequestParams(raw, items)).map((r) => r.id)

describe('параметри з адреси', () => {
  test('невідомі значення → значення за замовчуванням', () => {
    expect(readRequestParams({ service: 'nope', review: 'x', rating: '9', sort: 'x' }, items))
      .toEqual({ query: '', service: 'all', review: 'all', rating: 'all', sort: 'service', technician: 'all' })
  })

  test('«Без відгуку» скидає вибір оцінки', () => {
    expect(readRequestParams({ review: 'without', rating: '4' }, items).rating).toBe('all')
  })
})

describe('фільтри', () => {
  test('послуга — будь-яка з масиву serviceIds', () => {
    expect(run({ service: 'a' })).toEqual(['req-002'])
  })

  test('відгук і конкретна оцінка', () => {
    expect(run({ review: 'with' }).sort()).toEqual(['req-001', 'req-003', 'req-004'])
    expect(run({ review: 'without' })).toEqual(['req-002'])
    expect(run({ rating: '4' }).sort()).toEqual(['req-001', 'req-004'])
  })

  test('пошук за назвою будь-якої послуги заявки поєднується з фільтрами', () => {
    expect(run({ query: 'БАТАРЕЯ' })).toEqual(['req-002'])
    expect(run({ query: 'ноутбук', review: 'with' })).toEqual(['req-003'])
  })
})

describe('сортування', () => {
  test('за оцінкою: заявки без оцінки завжди внизу, однакові — у поточному порядку', () => {
    expect(run({ sort: 'rating-desc' })).toEqual(['req-001', 'req-004', 'req-003', 'req-002'])
    expect(run({ sort: 'rating-asc' })).toEqual(['req-003', 'req-001', 'req-004', 'req-002'])
  })

  test('за назвою послуги: вилучена послуга — у кінці', () => {
    expect(run({})).toEqual(['req-002', 'req-001', 'req-003', 'req-004'])
  })

  test('вихідна колекція не змінюється', () => {
    const before = requests.map((r) => r.id)
    run({ sort: 'cost-desc' })
    expect(requests.map((r) => r.id)).toEqual(before)
  })
})

test('«Мої заявки»: новіші першими; без дати — за номером заявки', async () => {
  const { newestFirst } = await import('../../src/domain/requestFilters.js')
  const list = [
    { id: 'req-002', createdAt: '' },
    { id: 'req-010', createdAt: '2026-11-20T10:00:00Z' },
    { id: 'req-003', createdAt: '' },
    { id: 'req-011', createdAt: '2026-11-21T10:00:00Z' },
  ]
  expect([...list].sort(newestFirst).map((r) => r.id)).toEqual(['req-011', 'req-010', 'req-003', 'req-002'])
})

describe('Л 9: «Спочатку непрочитані»', () => {
  const unreadRun = (raw, unread) =>
    filterRequests(requests, items, readRequestParams(raw, items), { unreadIds: new Set(unread) }).map((r) => r.id)

  test('непрочитані — першими, усередині груп порядок стабільний', () => {
    const base = run({ sort: 'service' })
    const unread = ['req-003', 'req-001']
    const expected = [...base.filter((id) => unread.includes(id)), ...base.filter((id) => !unread.includes(id))]
    expect(unreadRun({ sort: 'unread-first' }, unread)).toEqual(expected)
  })

  test('поєднується з фільтрами; без непрочитаних — звичайний порядок', () => {
    expect(unreadRun({ sort: 'unread-first', review: 'with' }, ['req-004'])[0]).toBe('req-004')
    expect(unreadRun({ sort: 'unread-first', review: 'without' }, ['req-004'])).toEqual(['req-002'])
    expect(unreadRun({ sort: 'unread-first' }, [])).toEqual(run({ sort: 'service' }))
  })
})

describe('Л 10: фільтр «Майстер»', () => {
  const assigned = requests.map((r, index) => ({ ...r, technicianId: ['tech-a', '', 'tech-b', 'tech-a'][index] }))
  const pick = (raw, unread = []) => filterRequests(
    assigned, items, readRequestParams(raw, items, [{ id: 'tech-a' }, { id: 'tech-b' }]),
    { unreadIds: new Set(unread), currentUserId: 'tech-a' },
  ).map((r) => r.id)

  test('поєднується з пошуком, відгуками й «Спочатку непрочитані»', () => {
    expect(pick({ technician: 'mine' }).sort()).toEqual(['req-001', 'req-004'])
    expect(pick({ technician: 'none' })).toEqual(['req-002'])
    expect(pick({ technician: 'tech-b', query: 'ноутбук' })).toEqual(['req-003'])
    expect(pick({ technician: 'mine', review: 'with', sort: 'unread-first' }, ['req-004'])).toEqual(['req-004', 'req-001'])
    expect(pick({ technician: 'tech-z' })).toHaveLength(4)
  })
})
