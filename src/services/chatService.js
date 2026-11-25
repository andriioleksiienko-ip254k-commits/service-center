import { SERVER_UNAVAILABLE_MESSAGE, ServiceError } from './ServiceError.js'
import { dataSource } from './requestService.js'
import { withSessionGuard } from './sessionEvents.js'

// Л 9: чат у межах заявки та сповіщення (сервер Express, server/routes/requests.js
// і server/routes/notifications.js). Працює в стандартному режимі API;
// у навчальному режимі mock (localStorage) чат вимкнено.
export const chatEnabled = dataSource === 'api'

async function send(url, { method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch(url, {
      method,
      signal,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ServiceError(SERVER_UNAVAILABLE_MESSAGE, { code: 'NETWORK' })
  }
  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (!response.ok) {
    const fallback = response.status >= 500 ? SERVER_UNAVAILABLE_MESSAGE : 'Не вдалося виконати дію.'
    const fieldErrors = data?.errors ? Object.values(data.errors).join(' ') : ''
    throw new ServiceError(fieldErrors || data?.message || fallback, {
      code: response.status === 422 ? 'VALIDATION' : 'HTTP',
      status: response.status,
      errors: data?.errors,
    })
  }
  return data
}

const path = (requestId) => `/api/requests/${encodeURIComponent(requestId)}`

// 401 з будь-якої дії переводить до входу (як і решта сервісів)
export const chatService = withSessionGuard({
  // { requestId, status, messages: [{ id, authorId, authorName, authorRole, own, text, createdAt }], lastReadId }
  getMessages(requestId, { signal } = {}) {
    return send(`${path(requestId)}/messages`, { signal })
  },
  // { message }
  sendMessage(requestId, text) {
    return send(`${path(requestId)}/messages`, { method: 'POST', body: { text } })
  },
  // { chat } — підсумок для поточного користувача після позначки прочитання
  markRead(requestId, messageId) {
    return send(`${path(requestId)}/read`, { method: 'POST', body: { messageId } })
  },
  // { items: [{ requestId, status, unread, lastUnreadAt, excerpt }], unreadTotal }
  getNotifications({ signal } = {}) {
    return send('/api/notifications', { signal })
  },
})
