import { describe, expect, test } from 'vitest'
import { CHAT_MESSAGE_MAX, chatSummary, excerpt, isLaterMessage, unreadMessages, validateMessage, validateStatusMessage } from '../../src/domain/chat.js'

const customer = { id: 'usr-1', role: 'customer' }
const tech1 = { id: 'tech-1', role: 'technician' }
const tech2 = { id: 'tech-2', role: 'technician' }
const messages = [
  { id: 'm1', authorId: 'tech-1', authorRole: 'technician', text: 'Чи погоджуєтеся на заміну батареї?', createdAt: '2026-11-20T10:00:00.000Z' },
  { id: 'm2', authorId: 'usr-1', authorRole: 'customer', text: 'Так, погоджуюся.', createdAt: '2026-11-20T10:05:00.000Z' },
  { id: 'm3', authorId: 'tech-2', authorRole: 'technician', text: 'Дякуємо, замовили батарею.', createdAt: '2026-11-20T10:10:00.000Z' },
]

describe('валідація тексту', () => {
  test('порожній і задовгий текст відхиляються, пробіли обрізаються', () => {
    expect(validateMessage('   ').ok).toBe(false)
    expect(validateMessage('x'.repeat(CHAT_MESSAGE_MAX + 1)).ok).toBe(false)
    expect(validateMessage('  Привіт  ')).toEqual({ ok: true, value: 'Привіт' })
  })

  test('«Потребує уточнення» вимагає пояснення, інші статуси — ні', () => {
    expect(validateStatusMessage('needs_clarification', '')).toEqual({ ok: false, error: 'Напишіть, що потрібно уточнити.' })
    expect(validateStatusMessage('needs_clarification', ' Яка модель? ')).toEqual({ ok: true, value: 'Яка модель?' })
    expect(validateStatusMessage('in_progress', '')).toEqual({ ok: true, value: '' })
  })
})

describe('непрочитані', () => {
  test('власні повідомлення не рахуються; рахується все після позначки', () => {
    expect(unreadMessages(messages, null, customer).map((m) => m.id)).toEqual(['m1', 'm3'])
    expect(unreadMessages(messages, 'm1', customer).map((m) => m.id)).toEqual(['m3'])
  })

  test('для майстра повідомлення інших майстрів не є новими; позначки в майстрів окремі', () => {
    expect(unreadMessages(messages, null, tech1).map((m) => m.id)).toEqual(['m2'])
    expect(chatSummary({ messages, reads: { 'tech-1': 'm2' } }, tech1).unread).toBe(0)
    expect(chatSummary({ messages, reads: { 'tech-1': 'm2' } }, tech2).unread).toBe(1)
  })

  test('підсумок: кількість, час і уривок останнього непрочитаного; старі записи без messages', () => {
    expect(chatSummary({ messages, reads: {} }, customer)).toEqual({
      total: 3, unread: 2, lastUnreadAt: '2026-11-20T10:10:00.000Z', lastUnreadText: 'Дякуємо, замовили батарею.',
    })
    expect(chatSummary({}, customer)).toEqual({ total: 0, unread: 0, lastUnreadAt: '', lastUnreadText: '' })
  })

  test('позначка прочитання рухається лише вперед; уривок обрізається', () => {
    expect(isLaterMessage(messages, 'm3', 'm1')).toBe(true)
    expect(isLaterMessage(messages, 'm1', 'm3')).toBe(false)
    expect(isLaterMessage(messages, 'zzz', null)).toBe(false)
    expect(excerpt('а '.repeat(100), 10)).toHaveLength(10)
  })
})
