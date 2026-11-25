// Л 3.2: єдиний тип відмови сервісу заявок (mock і API).
// code: рішення програми (NOT_FOUND, VALIDATION, ...); message: текст для користувача;
// status: HTTP статус для діагностики; errors: помилки за назвами полів.
// Л 10: record — актуальний запис, який джерело повернуло разом із відмовою
// (наприклад, CONFLICT: заявку вже взяв інший майстер — показуємо, хто саме).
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

// Повідомлення для інтерфейсу: технічні винятки не показуються користувачу
export function errorMessage(error) {
  return error instanceof ServiceError
    ? error.message
    : 'Не вдалося виконати операцію. Спробуйте ще раз.'
}

// Скасування читання (AbortController) не є збоєм сервісу
export function isAbortError(error) {
  return error?.name === 'AbortError'
}

// Л 7: сервер вимкнений або недоступний (мережева помилка чи відповідь 5xx
// без пояснення — так відповідає проксі Vite, коли Express не запущено)
export const SERVER_UNAVAILABLE_MESSAGE =
  'Сервер недоступний. Перевірте, чи запущено npm run server, і спробуйте ще раз.'
