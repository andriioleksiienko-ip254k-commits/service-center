import { serviceIdsOf } from './requestValidation.js'

// Л 4: послуги заявки для відображення. Для кожного id — запис каталогу
// або позначка, що послугу вилучено (старі заявки можуть посилатися на неї).
//   [{ id, item: запис каталогу | undefined, name }]
export function servicesOfRequest(request, items) {
  return serviceIdsOf(request).map((id) => {
    const item = items.find((entry) => entry.id === id)
    return { id, item, name: item ? item.name : `Послугу вилучено з каталогу (${id})` }
  })
}
