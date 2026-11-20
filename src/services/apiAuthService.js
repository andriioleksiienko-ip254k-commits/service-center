import { SERVER_UNAVAILABLE_MESSAGE, ServiceError } from './ServiceError.js'

// Л 4: запити автентифікації до сервера Express (server/routes/auth.js).
// Л 7: стандартний режим (VITE_DATA_SOURCE=api за замовчуванням).
// Профіль: PATCH /api/profile.
// Cookie сесії HttpOnly: JavaScript його не читає, браузер надсилає сам.
const AUTH_BASE = '/api/auth'

// url — повна відносна адреса API, наприклад '/api/auth/me' або '/api/profile'
async function send(url, { method = 'GET', body } = {}) {
  let response
  try {
    response = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  } catch {
    throw new ServiceError(SERVER_UNAVAILABLE_MESSAGE, { code: 'NETWORK' })
  }

  if (response.status === 204) return null
  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    // 5xx без пояснення від Express — сервер вимкнений (відповідь проксі Vite)
    const fallback = response.status >= 500 ? SERVER_UNAVAILABLE_MESSAGE : 'Сервер не виконав дію.'
    throw new ServiceError(data?.message || fallback, {
      code: response.status === 422 ? 'VALIDATION' : 'HTTP',
      status: response.status,
      errors: data?.errors,
    })
  }
  return data
}

export const apiAuthService = {
  async getCurrentUser() {
    const data = await send(`${AUTH_BASE}/me`)
    return data?.user ?? null
  },
  async login(credentials) {
    return (await send(`${AUTH_BASE}/login`, { method: 'POST', body: credentials })).user
  },
  async register(input) {
    return (await send(`${AUTH_BASE}/register`, { method: 'POST', body: input })).user
  },
  async updateProfile(input) {
    return (await send('/api/profile', { method: 'PATCH', body: input })).user
  },
  async logout() {
    await send(`${AUTH_BASE}/logout`, { method: 'POST' })
  },
}
