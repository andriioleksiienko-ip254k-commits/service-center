import { serviceIdsOf } from './requestValidation.js'

export function servicesOfRequest(request, items) {
  return serviceIdsOf(request).map((id) => {
    const item = items.find((entry) => entry.id === id)
    return { id, item, name: item ? item.name : `Послугу вилучено з каталогу (${id})` }
  })
}
