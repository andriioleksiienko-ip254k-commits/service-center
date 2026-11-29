export class ServiceError extends Error {
  constructor(message, { code = 'UNKNOWN', status, errors, record } = {}) {
    super(message)
    this.name = 'ServiceError'
    this.code = code
    this.status = status
    this.errors = errors
    this.record = record
  }
}

export function errorMessage(error) {
  return error instanceof ServiceError
    ? error.message
    : 'Не вдалося виконати операцію. Спробуйте ще раз.'
}

export function isAbortError(error) {
  return error?.name === 'AbortError'
}

export const SERVER_UNAVAILABLE_MESSAGE =
  'Сервер недоступний. Перевірте, чи запущено npm run server, і спробуйте ще раз.'
