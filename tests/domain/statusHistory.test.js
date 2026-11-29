import { describe, expect, test } from 'vitest'
import {
  assignRoundRobin,
  matchesTechnician,
  readTechnicianFilter,
  statusHistoryOf,
  withStatusChange,
} from '../../src/domain/statusHistory.js'

describe('історія статусів', () => {
  test('стара заявка: лише відомі дати', () => {
    expect(statusHistoryOf({ status: 'in_progress', createdAt: '2026-11-20T10:00:00.000Z' }))
      .toEqual([{ status: 'new', changedAt: '2026-11-20T10:00:00.000Z' }])
    expect(statusHistoryOf({ status: 'accepted' })).toEqual([])
  })

  test('некоректні записи відкидаються', () => {
    expect(statusHistoryOf({ statusHistory: [
      { status: 'new', changedAt: '2026-11-20T10:00:00.000Z' },
      { status: 'nope', changedAt: '2026-11-20T11:00:00.000Z' },
      { status: 'accepted', changedAt: 'вчора' },
      null,
    ] })).toEqual([{ status: 'new', changedAt: '2026-11-20T10:00:00.000Z' }])
  })

  test('той самий статус не доповнює історію; повторні переходи лишаються всі', () => {
    let record = { status: 'new', statusHistory: [{ status: 'new', changedAt: '2026-11-25T08:15:00.000Z' }] }
    expect(withStatusChange(record, 'new', '2026-11-25T09:00:00.000Z')).toHaveLength(1)
    const steps = ['in_progress', 'needs_clarification', 'in_progress']
    steps.forEach((status, index) => {
      record = { status, statusHistory: withStatusChange(record, status, `2026-11-26T1${index}:00:00.000Z`) }
    })
    expect(record.statusHistory.map((entry) => entry.status)).toEqual(['new', ...steps])
  })
})

describe('майстер', () => {
  const records = [
    { id: 'req-1', technicianId: 'tech-a' },
    { id: 'req-2', technicianId: '' },
    { id: 'req-3' },
    { id: 'req-4', technicianId: 'tech-b' },
  ]
  const pick = (filter, me = 'tech-a') => records.filter((r) => matchesTechnician(r, filter, me)).map((r) => r.id)

  test('усі, мої, без майстра, конкретний майстер', () => {
    expect(pick('all')).toEqual(['req-1', 'req-2', 'req-3', 'req-4'])
    expect(pick('mine')).toEqual(['req-1'])
    expect(pick('mine', '')).toEqual([])
    expect(pick('none')).toEqual(['req-2', 'req-3'])
    expect(pick('tech-b')).toEqual(['req-4'])
  })

  test('значення з адреси: невідомий майстер → «Усі майстри»; до завантаження списку — без змін', () => {
    const technicians = [{ id: 'tech-a', name: 'А' }]
    expect(readTechnicianFilter('tech-z', technicians)).toBe('all')
    expect(readTechnicianFilter('tech-a', technicians)).toBe('tech-a')
    expect(readTechnicianFilter('tech-z', null)).toBe('tech-z')
    expect(readTechnicianFilter(null, technicians)).toBe('all')
  })

  test('розподіл по черзі лише непризначених; один майстер отримує всі', () => {
    const copy = records.map((r) => ({ ...r }))
    expect(assignRoundRobin(copy, ['tech-x', 'tech-y'])).toBe(2)
    expect(copy.map((r) => r.technicianId)).toEqual(['tech-a', 'tech-x', 'tech-y', 'tech-b'])
    const single = [{ id: '1' }, { id: '2' }]
    assignRoundRobin(single, ['tech-x'])
    expect(single.map((r) => r.technicianId)).toEqual(['tech-x', 'tech-x'])
    expect(assignRoundRobin([{ id: '3' }], [])).toBe(0)
  })
})
