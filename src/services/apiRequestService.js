import { SERVER_UNAVAILABLE_MESSAGE, ServiceError, isAbortError } from './ServiceError.js'
import { toRequest, toRequestInput, toRequestList, toTechnicianList } from './requestContract.js'

// Л 3.2: адаптер того самого контракту для сумісного REST API через fetch.
// Л 4: сервер Express (server/), сесія в HttpOnly cookie надсилається автоматично
// (credentials: 'same-origin'); 401 — потрібен вхід, 403 — роль не підходить.
// Очікувані запити відносно базової адреси:
//   GET    /requests       -> 200, масив заявок
//   GET    /requests/:id   -> 200, заявка | 404
//   POST   /requests       -> 201, повний створений запис
//   PUT    /requests/:id   -> 200, повний оновлений запис | 404
//   PATCH  /requests/:id/status { status } -> 200, запис із новим статусом (Л 5)
//   GET    /requests/mine  -> 200, заявки активного клієнта (Л 6)
//   POST   /requests/:id/review { rating, comment } -> 200, заявка з відгуком (Л 6)
//   DELETE /requests/:id   -> 204 без тіла | 404
//   POST   /requests/:id/assign -> 200 заявка з майстром | 409 { message, request } (Л 10)
//   GET    /technicians    -> 200 [{ id, name }] (Л 10)
// Інший формат фактичного API адаптують тут, а не в компонентах.
// Автоматичного повернення до mock при помилці немає.
export function createApiRequestService(baseUrl) {
  if (!baseUrl?.trim()) {
    throw new ServiceError('Не налаштовано адресу API.', { code: 'CONFIG' })
  }
  const base = baseUrl.trim().replace(/\/+$/, '')

  async function request(path, { method = 'GET', body, signal } = {}) {
    let response
    try {
      response = await fetch(`${base}${path}`, {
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
      if (isAbortError(error)) throw error
      throw new ServiceError(SERVER_UNAVAILABLE_MESSAGE, { code: 'NETWORK' })
    }

    // 404/500 не відхиляють Promise fetch: перевіряємо response.ok
    if (!response.ok) {
      // Сервер може пояснити помилку: { message, errors } (errors — за назвами полів)
      let details = null
      try {
        details = await response.json()
      } catch {
        details = null
      }
      const messages = {
        400: 'Сервіс відхилив дані заявки.',
        401: 'Для цієї дії потрібна автентифікація.',
        403: 'Сервіс не дозволяє цю дію.',
        404: 'Заявку не знайдено.',
        409: 'Дані змінилися. Оновіть їх перед повторною дією.',
        422: 'Сервіс не прийняв значення полів.',
        429: 'Забагато запитів. Повторіть дію пізніше.',
      }
      // 5xx без пояснення від Express — сервер вимкнений (відповідь проксі Vite)
      const fallback = response.status >= 500
        ? SERVER_UNAVAILABLE_MESSAGE
        : messages[response.status] || 'Сервіс тимчасово не може виконати дію.'
      throw new ServiceError(
        details?.message || fallback,
        {
          code: response.status === 404 ? 'NOT_FOUND'
            : response.status === 422 ? 'VALIDATION'
              : response.status === 409 ? 'CONFLICT' : 'HTTP',
          status: response.status,
          errors: details?.errors,
          record: details?.request,
        },
      )
    }

    if (response.status === 204) return undefined
    try {
      return await response.json()
    } catch (error) {
      if (isAbortError(error)) throw error
      throw new ServiceError('Сервіс повернув відповідь не у форматі JSON.', {
        code: 'BAD_DATA',
      })
    }
  }

  function recordPath(id) {
    return `/requests/${encodeURIComponent(id)}`
  }

  return {
    async getAll({ signal } = {}) {
      return toRequestList(await request('/requests', { signal }))
    },

    async getById(id, { signal } = {}) {
      const record = toRequest(await request(recordPath(id), { signal }))
      if (record.id !== id) {
        throw new ServiceError('Сервіс повернув іншу заявку.', { code: 'BAD_DATA' })
      }
      return record
    },

    async create(input) {
      return toRequest(await request('/requests', {
        method: 'POST',
        body: toRequestInput(input),
      }))
    },

    async update(id, input) {
      const record = toRequest(await request(recordPath(id), {
        method: 'PUT',
        body: toRequestInput(input),
      }))
      if (record.id !== id) {
        throw new ServiceError('Сервіс змінив ідентифікатор заявки.', { code: 'BAD_DATA' })
      }
      return record
    },

    async getMine({ signal } = {}) {
      return toRequestList(await request('/requests/mine', { signal }))
    },

    async addReview(id, input) {
      return toRequest(await request(`${recordPath(id)}/review`, {
        method: 'POST',
        body: { rating: input?.rating, comment: input?.comment },
      }))
    },

    // Л 9: статус і пояснення (для «Потребує уточнення») — один запит
    async updateStatus(id, status, message = '') {
      const record = toRequest(await request(`${recordPath(id)}/status`, {
        method: 'PATCH',
        body: { status, message },
      }))
      if (record.id !== id) {
        throw new ServiceError('Джерело повернуло запис з іншим ідентифікатором.', {
          code: 'BAD_DATA',
        })
      }
      return record
    },

    async delete(id) {
      await request(recordPath(id), { method: 'DELETE' })
    },

    // Л 10: майстра визначає сесія на сервері, тіло запиту порожнє
    async assign(id) {
      try {
        return toRequest(await request(`${recordPath(id)}/assign`, { method: 'POST' }))
      } catch (error) {
        // 409: разом із повідомленням — актуальний запис (хто вже взяв заявку)
        if (error?.code === 'CONFLICT' && error.record) {
          try {
            error.record = toRequest(error.record)
          } catch {
            error.record = undefined
          }
        }
        throw error
      }
    },

    async getTechnicians({ signal } = {}) {
      return toTechnicianList(await request('/technicians', { signal }))
    },
  }
}
