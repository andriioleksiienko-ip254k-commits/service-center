import { SERVER_UNAVAILABLE_MESSAGE, ServiceError } from './ServiceError.js'
import { dataSource } from './requestService.js'
import { withSessionGuard } from './sessionEvents.js'

export const chatEnabled = dataSource === 'api'

async function send(url, { method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch(url, {
      method,
      signal,
      cache: 'no-store',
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

export const chatService = withSessionGuard({
  getMessages(requestId, { signal } = {}) {
    return send(`${path(requestId)}/messages`, { signal })
  },
  sendMessage(requestId, text) {
    return send(`${path(requestId)}/messages`, { method: 'POST', body: { text } })
  },
  markRead(requestId, messageId) {
    return send(`${path(requestId)}/read`, { method: 'POST', body: { messageId } })
  },
  getNotifications({ signal } = {}) {
    return send('/api/notifications', { signal })
  },
})
