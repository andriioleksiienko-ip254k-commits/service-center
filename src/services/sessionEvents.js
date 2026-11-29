const listeners = new Set()

export function onUnauthorized(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function notifyUnauthorized() {
  listeners.forEach((listener) => listener())
}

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
