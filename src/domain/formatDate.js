// Л 6: дата й час українською, наприклад «20 лист. 2026 р., 22:24».
// Порожній або некоректний рядок -> ''.
const formatter = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date)
}

// Л 10: компактний формат для історії статусів, наприклад «25.11.2026, 10:15»
const shortFormatter = new Intl.DateTimeFormat('uk-UA', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

export function formatShortDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : shortFormatter.format(date)
}
