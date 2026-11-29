import { apiAuthService } from './apiAuthService.js'
import { localAuthService } from './localAuthService.js'
import { dataSource } from './requestService.js'
import { withSessionGuard } from './sessionEvents.js'

export const authService = withSessionGuard(
  dataSource === 'api' ? apiAuthService : localAuthService,
  { except: ['getCurrentUser', 'login', 'register', 'logout'] },
)
