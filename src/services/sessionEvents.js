// Л 8 (дефект B): повідомлення «серверна сесія завершилася».
// Коли будь-який запит повертає 401 (перезапуск сервера, минув строк cookie),
// AuthProvider дізнається про це й переводить застосунок у стан гостя;
// RequireRole тоді веде на сторінку входу, а чернетка заявки лишається.
const listeners = new Set()

export function onUnauthorized(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function notifyUnauthorized() {
  listeners.forEach((listener) => listener())
}

// Обгортка сервісу: методи працюють як раніше, але відмова зі status 401
// додатково викликає notifyUnauthorized(). except — методи, де 401 означає
// інше (наприклад, неправильний пароль під час входу).
export function withSessionGuard(service, { except = [] } = {}) {
  const guarded = {}
  Object.entries(service).forEach(([name, method]) => {
    if (typeof method !== 'function' || except.includes(name)) {
      guarded[name] = method
      return
    }
    guarded[name] = async (...args) => {
      try {
        return await method(...args)
      } catch (error) {
        if (error?.status === 401) notifyUnauthorized()
        throw error
      }
    }
  })
  return guarded
}
