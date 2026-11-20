import { failNextMockRequest, mockRequestService } from './mockRequestService.js'
import { createApiRequestService } from './apiRequestService.js'
import { assertRequestService } from './requestContract.js'
import { withSessionGuard } from './sessionEvents.js'

// Л 3.2: єдине місце вибору реалізації контракту заявок.
// Л 7: за замовчуванням api — спільні акаунти, профілі й заявки на сервері Express
// (npm run server + npm run dev; Vite пересилає /api на сервер).
// VITE_DATA_SOURCE=mock — навчальний режим Л 4.1 без сервера (localStorage браузера).
// VITE_API_BASE_URL — інша адреса API (за замовчуванням /api).
// Решта коду імпортує лише requestService; компоненти від mock/API не залежать.
export const dataSource = import.meta.env.VITE_DATA_SOURCE || 'api'

function selectService() {
  if (dataSource === 'mock') {
    // Лише для ручної перевірки в режимі розробки: window.failNextMockRequest('create')
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      window.failNextMockRequest = failNextMockRequest
    }
    return mockRequestService
  }
  if (dataSource === 'api') {
    return createApiRequestService(import.meta.env.VITE_API_BASE_URL || '/api')
  }
  // Помилку конфігурації не приховуємо мовчазним перемиканням на mock
  throw new Error(`Unsupported data source: ${dataSource}`)
}

// Л 8: відповідь 401 з будь-якого методу повідомляє AuthProvider (дефект B)
export const requestService = withSessionGuard(assertRequestService(selectService(), dataSource))
