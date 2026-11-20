// Л 6: дата й час українською, наприклад «20 лист. 2026 р., 22:24».
// Порожній або некоректний рядок -> ''.
const formatter = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date)
}
