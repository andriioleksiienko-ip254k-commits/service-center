export const CHAT_MESSAGE_MAX = 2000
export const CLARIFICATION_STATUS = 'needs_clarification'
export const EXCERPT_LENGTH = 80

export function messagesOf(record) {
  return Array.isArray(record?.messages) ? record.messages : []
}

export function readsOf(record) {
  return record?.reads && typeof record.reads === 'object' ? record.reads : {}
}

export function validateMessage(text, { emptyMessage = 'Напишіть повідомлення.' } = {}) {
  const value = typeof text === 'string' ? text.trim() : ''
  if (value === '') return { ok: false, error: emptyMessage }
  if (value.length > CHAT_MESSAGE_MAX) {
    return { ok: false, error: `Повідомлення має містити не більше ${CHAT_MESSAGE_MAX} символів.` }
  }
  return { ok: true, value }
}

export function validateStatusMessage(status, text) {
  if (status !== CLARIFICATION_STATUS && (typeof text !== 'string' || text.trim() === '')) {
    return { ok: true, value: '' }
  }
  return validateMessage(text, { emptyMessage: 'Напишіть, що потрібно уточнити.' })
}

function isFromOtherSide(message, viewer) {
  if (message.authorId === viewer.id) return false
  if (viewer.role === 'technician' && message.authorRole === 'technician') return false
  return true
}

export function unreadMessages(messages, lastReadId, viewer) {
  const readIndex = lastReadId ? messages.findIndex((message) => message.id === lastReadId) : -1
  return messages.slice(readIndex + 1).filter((message) => isFromOtherSide(message, viewer))
}

export function isLaterMessage(messages, messageId, currentReadId) {
  const next = messages.findIndex((message) => message.id === messageId)
  if (next === -1) return false
  const current = currentReadId ? messages.findIndex((message) => message.id === currentReadId) : -1
  return next > current
}

export function excerpt(text, length = EXCERPT_LENGTH) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean
}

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
