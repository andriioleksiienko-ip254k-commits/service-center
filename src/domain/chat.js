// Л 9: правила чату в межах заявки — спільні для сервера й React.
// У заявці:
//   messages: [{ id, authorId, authorRole, text, createdAt }] — у порядку надсилання;
//             автора, його роль і час визначає сервер
//   reads:    { [userId]: id останнього прочитаного повідомлення }
// Старі заявки без messages/reads читаються як порожній масив і порожній об'єкт.

export const CHAT_MESSAGE_MAX = 2000
export const CLARIFICATION_STATUS = 'needs_clarification'
export const EXCERPT_LENGTH = 80

export function messagesOf(record) {
  return Array.isArray(record?.messages) ? record.messages : []
}

export function readsOf(record) {
  return record?.reads && typeof record.reads === 'object' ? record.reads : {}
}

// Текст повідомлення: обов'язковий після видалення крайніх пробілів, до CHAT_MESSAGE_MAX символів
export function validateMessage(text, { emptyMessage = 'Напишіть повідомлення.' } = {}) {
  const value = typeof text === 'string' ? text.trim() : ''
  if (value === '') return { ok: false, error: emptyMessage }
  if (value.length > CHAT_MESSAGE_MAX) {
    return { ok: false, error: `Повідомлення має містити не більше ${CHAT_MESSAGE_MAX} символів.` }
  }
  return { ok: true, value }
}

// «Потребує уточнення» вимагає пояснення; для інших статусів текст необов'язковий
export function validateStatusMessage(status, text) {
  if (status !== CLARIFICATION_STATUS && (typeof text !== 'string' || text.trim() === '')) {
    return { ok: true, value: '' }
  }
  return validateMessage(text, { emptyMessage: 'Напишіть, що потрібно уточнити.' })
}

// Чи адресоване повідомлення цьому користувачу (тобто від «іншої сторони»):
// власні — ні; для майстра повідомлення інших майстрів — теж ні (це листування
// сервісу з клієнтом), сповіщення майстру дає лише відповідь клієнта.
function isFromOtherSide(message, viewer) {
  if (message.authorId === viewer.id) return false
  if (viewer.role === 'technician' && message.authorRole === 'technician') return false
  return true
}

// Непрочитані для користувача viewer = { id, role }: повідомлення іншої сторони
// після його останнього прочитаного. Власні повідомлення в лічильник не входять.
export function unreadMessages(messages, lastReadId, viewer) {
  const readIndex = lastReadId ? messages.findIndex((message) => message.id === lastReadId) : -1
  return messages.slice(readIndex + 1).filter((message) => isFromOtherSide(message, viewer))
}

// Чи просуває messageId позначку прочитання вперед (назад не повертаємо)
export function isLaterMessage(messages, messageId, currentReadId) {
  const next = messages.findIndex((message) => message.id === messageId)
  if (next === -1) return false
  const current = currentReadId ? messages.findIndex((message) => message.id === currentReadId) : -1
  return next > current
}

// Короткий уривок для сповіщення
export function excerpt(text, length = EXCERPT_LENGTH) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean
}

// Підсумок розмови для користувача viewer = { id, role } (те, що бачать дзвіночок і кружечки)
export function chatSummary(record, viewer) {
  const messages = messagesOf(record)
  const unread = unreadMessages(messages, readsOf(record)[viewer.id], viewer)
  const last = unread[unread.length - 1]
  return {
    total: messages.length,
    unread: unread.length,
    lastUnreadAt: last?.createdAt ?? '',
    lastUnreadText: last ? excerpt(last.text) : '',
  }
}
