import { failNextMockRequest, mockRequestService } from './mockRequestService.js'
import { createApiRequestService } from './apiRequestService.js'
import { assertRequestService } from './requestContract.js'
import { withSessionGuard } from './sessionEvents.js'

export const dataSource = import.meta.env.VITE_DATA_SOURCE || 'api'

function selectService() {
  if (dataSource === 'mock') {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      window.failNextMockRequest = failNextMockRequest
    }
    return mockRequestService
  }
  if (dataSource === 'api') {
    return createApiRequestService(import.meta.env.VITE_API_BASE_URL || '/api')
  }
  throw new Error(`Unsupported data source: ${dataSource}`)
}

export const requestService = withSessionGuard(assertRequestService(selectService(), dataSource))
