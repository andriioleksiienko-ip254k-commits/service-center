// Л 8: чисті функції каталогу (раніше всередині useServiceFilters).
// Правила не змінено, лише винесено, щоб їх можна було тестувати без React.

// Різні апострофи (' ʼ `) зводимо до одного, щоб «комп'ютер» знаходив «комп’ютер»
export function normalizeSearch(text) {
  return String(text ?? '').trim().toLocaleLowerCase('uk').replace(/['ʼ`]/g, '’')
}

// Унікальні теги всіх послуг, відсортовані за українською абеткою
export function collectTags(items) {
  const tags = []
  items.forEach((item) => {
    (item.tags ?? []).forEach((tag) => {
      if (!tags.includes(tag)) tags.push(tag)
    })
  })
  return tags.sort((a, b) => a.localeCompare(b, 'uk'))
}

// Спочатку доступні, потім недоступні; усередині груп — початковий порядок
export function availableFirst(items) {
  return [
    ...items.filter((item) => item.available),
    ...items.filter((item) => !item.available),
  ]
}

// Послуга має відповідати пошуку за назвою, тегам («хоча б один») і доступності одночасно.
//   { query: string, selectedTags: string[], availableOnly: boolean }
export function filterServices(items, { query = '', selectedTags = [], availableOnly = false } = {}) {
  const normalizedQuery = normalizeSearch(query)
  const matched = items.filter((item) => (
    normalizeSearch(item.name).includes(normalizedQuery)
    && (selectedTags.length === 0 || (item.tags ?? []).some((tag) => selectedTags.includes(tag)))
    && (!availableOnly || item.available)
  ))
  return availableFirst(matched)
}

// Послуги з переданого списку id, які зараз не можна замовити (є в каталозі, але available: false).
// Використовують оформлення заявки, локальний сервіс і сервер — одне правило для всіх.
export function unavailableServices(serviceIds, items) {
  return serviceIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item) => item && !item.available)
}

// Текст для повідомлення: «Матриця», «Блок живлення»
export function quotedNames(items) {
  return items.map((item) => `«${item.name}»`).join(', ')
}
