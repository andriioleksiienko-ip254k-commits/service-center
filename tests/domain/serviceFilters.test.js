import { expect, test } from 'vitest'
import { availableFirst, collectTags, filterServices, normalizeSearch, unavailableServices } from '../../src/domain/serviceFilters.js'
import { services } from '../../src/data/services.js'

const items = [
  { id: '1', name: 'Заміна матриці ноутбука', tags: ['Ноутбуки', 'Екрани'], available: false },
  { id: '2', name: 'Чищення комп’ютера', tags: ['Комп’ютери'], available: true },
  { id: '3', name: 'Заміна екрана телефона', tags: ['Телефони', 'Екрани'], available: true },
  { id: '4', name: 'Блок живлення', tags: ['Комп’ютери', 'Живлення'], available: false },
  { id: '5', name: 'Роз’єм телефона', tags: ['Телефони', 'Живлення'], available: true },
]
const names = (list) => list.map((item) => item.id)

test('пошук не залежить від регістру, пробілів і виду апострофа', () => {
  expect(normalizeSearch("  КОМП'ЮТЕР ")).toBe('комп’ютер')
  expect(names(filterServices(items, { query: "комп'ютера" }))).toEqual(['2'])
})

test('теги за правилом «хоча б один»', () => {
  expect(names(filterServices(items, { selectedTags: ['Телефони', 'Екрани'] }))).toEqual(['3', '5', '1'])
})

test('доступні першими, усередині груп порядок каталогу; «Лише доступні» прибирає решту', () => {
  expect(names(filterServices(items))).toEqual(['2', '3', '5', '1', '4'])
  expect(names(filterServices(items, { availableOnly: true }))).toEqual(['2', '3', '5'])
  expect(names(availableFirst([]))).toEqual([])
})

test('пошук, теги й доступність діють разом', () => {
  expect(names(filterServices(items, { query: 'заміна', selectedTags: ['Екрани'], availableOnly: true }))).toEqual(['3'])
})

test('список тегів унікальний і відсортований за українською абеткою', () => {
  expect(collectTags(items)).toEqual(['Екрани', 'Живлення', 'Комп’ютери', 'Ноутбуки', 'Телефони'])
})

test('недоступні послуги з вибору (правило для оформлення, сервісу й сервера)', () => {
  expect(names(unavailableServices(['2', '1', 'zzz'], items))).toEqual(['1'])
})

test('реальний каталог: 13 послуг, недоступні — srv-002 і srv-013', () => {
  expect(services).toHaveLength(13)
  expect(filterServices(services).slice(-2).map((item) => item.id)).toEqual(['srv-002', 'srv-013'])
})
