// Позначка доступності: текст + колір + значок (див. .status у index.css).
// Л 5: недоступна послуга — нейтральна сіра позначка, текст картки лишається читабельним.
export default function AvailabilityBadge({ available }) {
  const label = available ? 'Доступна для замовлення' : 'Тимчасово недоступна'
  const className = available ? 'status available' : 'status'

  return <span className={className}>{label}</span>
}
