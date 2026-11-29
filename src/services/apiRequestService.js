import { SERVER_UNAVAILABLE_MESSAGE, ServiceError, isAbortError } from './ServiceError.js'
import { toRequest, toRequestInput, toRequestList, toTechnicianList } from './requestContract.js'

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

    if (!response.ok) {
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

    async assign(id) {
      try {
        return toRequest(await request(`${recordPath(id)}/assign`, { method: 'POST' }))
      } catch (error) {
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
