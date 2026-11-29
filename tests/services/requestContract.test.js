import { expect, test } from 'vitest'
import { toRequest } from '../../src/services/requestContract.js'

test('старий запис: serviceId → serviceIds, без статусу → «new», без відгуку → null', () => {
  const record = toRequest({
    id: 'req-001', serviceId: 'srv-001', deviceType: 'Ноутбук', brand: 'HP', model: '', problem: 'Гріється', maxCost: 800,
  })
  expect(record).toMatchObject({ serviceIds: ['srv-001'], status: 'new', review: null, customerId: '' })
})

test('пошкоджений запис відхиляється з кодом BAD_DATA', () => {
  expect(() => toRequest({ id: 'req-1', serviceIds: [] })).toThrow(expect.objectContaining({ code: 'BAD_DATA' }))
})
