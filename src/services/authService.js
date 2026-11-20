import { apiAuthService } from './apiAuthService.js'
import { localAuthService } from './localAuthService.js'
import { dataSource } from './requestService.js'
import { withSessionGuard } from './sessionEvents.js'

// Л 4.1: єдине місце вибору реалізації входу й реєстрації.
// mock (за замовчуванням) — localStorage браузера, сервер не потрібен;
// api — сервер Express (server/), сесія в HttpOnly cookie.
// Л 8: 401 під час збереження профілю означає завершену сесію (дефект B).
// Для входу 401 — це неправильний пароль, тому login та інші методи входу не обгортаються.
export const authService = withSessionGuard(
  dataSource === 'api' ? apiAuthService : localAuthService,
  { except: ['getCurrentUser', 'login', 'register', 'logout'] },
)
