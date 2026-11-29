export function normalizeSearch(text) {
  return String(text ?? '').trim().toLocaleLowerCase('uk').replace(/['ʼ`]/g, '’')
}

export function collectTags(items) {
  const tags = []
  items.forEach((item) => {
    (item.tags ?? []).forEach((tag) => {
      if (!tags.includes(tag)) tags.push(tag)
    })
  })
  return tags.sort((a, b) => a.localeCompare(b, 'uk'))
}

export function availableFirst(items) {
  return [
    ...items.filter((item) => item.available),
    ...items.filter((item) => !item.available),
  ]
}

export function filterServices(items, { query = '', selectedTags = [], availableOnly = false } = {}) {
  const normalizedQuery = normalizeSearch(query)
  const matched = items.filter((item) => (
    normalizeSearch(item.name).includes(normalizedQuery)
    && (selectedTags.length === 0 || (item.tags ?? []).some((tag) => selectedTags.includes(tag)))
    && (!availableOnly || item.available)
  ))
  return availableFirst(matched)
}

export function unavailableServices(serviceIds, items) {
  return serviceIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item) => item && !item.available)
}

export function quotedNames(items) {
  return items.map((item) => `«${item.name}»`).join(', ')
}
