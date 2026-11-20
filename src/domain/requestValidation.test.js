import { describe, expect, test } from 'vitest'
import { REQUEST_LIMITS, estimateTotal, serviceIdsOf, validateRequest } from './requestValidation.js'

// Невеликий довідник: правила залежать лише від id і стартових цін
const catalog = [
  { id: 'a', name: 'Чищення', price: 500, available: true },
  { id: 'b', name: 'Батарея', price: 700, available: true },
  { id: 'c', name: 'Матриця', price: 1500, available: false },
]

const valid = {
  serviceIds: ['a'],
  deviceType: 'Ноутбук',
  brand: 'HP',
  model: '',
  problem: 'Гріється під навантаженням',
  maxCost: '600',
}

describe('нормалізація', () => {
  test('пробіли навколо тексту прибираються, сума перетворюється на число', () => {
    const result = validateRequest({ ...valid, deviceType: '  Ноутбук ', brand: ' HP ', maxCost: ' 600 ' }, catalog)
    expect(result.ok).toBe(true)
    expect(result.value).toMatchObject({ deviceType: 'Ноутбук', brand: 'HP', maxCost: 600, serviceIds: ['a'] })
  })

  test('старий запис з одним serviceId читається як масив з однієї послуги', () => {
    expect(serviceIdsOf({ serviceId: 'a' })).toEqual(['a'])
    expect(serviceIdsOf({ serviceIds: ['a', 'b'] })).toEqual(['a', 'b'])
    expect(serviceIdsOf({})).toEqual([])
    const { serviceIds: _ids, ...legacy } = valid
    expect(validateRequest({ ...legacy, serviceId: 'a' }, catalog).value.serviceIds).toEqual(['a'])
  })
})

describe('граничні значення', () => {
  const field = (name, value) => validateRequest({ ...valid, [name]: value, maxCost: '5000' }, catalog)

  test.each([
    ['deviceType', REQUEST_LIMITS.deviceType.min - 1, false],
    ['deviceType', REQUEST_LIMITS.deviceType.min, true],
    ['deviceType', REQUEST_LIMITS.deviceType.max, true],
    ['deviceType', REQUEST_LIMITS.deviceType.max + 1, false],
    ['problem', REQUEST_LIMITS.problem.min - 1, false],
    ['problem', REQUEST_LIMITS.problem.min, true],
    ['problem', REQUEST_LIMITS.problem.max, true],
    ['problem', REQUEST_LIMITS.problem.max + 1, false],
    ['model', REQUEST_LIMITS.model.max, true],
    ['model', REQUEST_LIMITS.model.max + 1, false],
  ])('%s довжиною %i → ok=%s', (name, length, ok) => {
    expect(field(name, 'x'.repeat(length)).ok).toBe(ok)
  })

  test.each([
    ['0', false], ['1', false], ['500', true], ['100000', true], ['100001', false], ['12.5', false], ['abc', false], ['', false],
  ])('максимальна вартість «%s» → ok=%s', (maxCost, ok) => {
    expect(validateRequest({ ...valid, maxCost }, catalog).ok).toBe(ok)
  })
})

describe('предметна залежність: бюджет і послуги', () => {
  test('орієнтовна сума — сума стартових цін; невідомі id не враховуються', () => {
    expect(estimateTotal(['a', 'b'], catalog)).toBe(1200)
    expect(estimateTotal(['a', 'zzz'], catalog)).toBe(500)
  })

  test('бюджет рівно на суму цін приймається, на 1 грн менше — ні', () => {
    const two = { ...valid, serviceIds: ['a', 'b'] }
    expect(validateRequest({ ...two, maxCost: '1200' }, catalog).ok).toBe(true)
    const result = validateRequest({ ...two, maxCost: '1199' }, catalog)
    expect(result.errors.maxCost).toBe('Вибрані послуги коштують від 1200 грн: укажіть не менше 1200.')
  })

  test.each([
    [[], 'Додайте до заявки хоча б одну послугу з каталогу.'],
    [['a', 'zzz'], 'Заявка містить послугу, якої немає в каталозі.'],
    [['a', 'a'], 'Кожну послугу можна додати до заявки лише один раз.'],
  ])('послуги %j → %s', (serviceIds, message) => {
    expect(validateRequest({ ...valid, serviceIds, maxCost: '5000' }, catalog).errors.serviceIds).toBe(message)
  })

  test('правило бюджету не дублює помилку, коли список послуг некоректний', () => {
    const result = validateRequest({ ...valid, serviceIds: [], maxCost: '1' }, catalog)
    expect(result.errors.maxCost).toBeUndefined()
  })
})

// Дефект C (знайдено в Л 8): Number() приймав експоненту, шістнадцятковий запис і дроби з нулем,
// тож «1e3» або «0x3e8» проходили як «ціле число гривень» і в браузері, і на сервері.
describe('дефект C: максимальна вартість — лише цифри', () => {
  test.each(['1e3', '0x3e8', '1000.0', '+1000', '1 000', '-1000'])('«%s» відхиляється', (maxCost) => {
    expect(validateRequest({ ...valid, maxCost }, catalog).errors.maxCost)
      .toBe('Вартість має бути цілим числом гривень від 1 до 100000.')
  })

  test('пробіли навколо й число з JSON (редагування майстром) приймаються', () => {
    expect(validateRequest({ ...valid, maxCost: ' 1000 ' }, catalog).value.maxCost).toBe(1000)
    expect(validateRequest({ ...valid, maxCost: 1000 }, catalog).value.maxCost).toBe(1000)
  })
})
