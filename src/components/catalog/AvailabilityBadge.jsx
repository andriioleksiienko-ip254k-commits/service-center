export default function AvailabilityBadge({ available }) {
  const label = available ? 'Доступна для замовлення' : 'Тимчасово недоступна'
  const className = available ? 'status available' : 'status'

  return <span className={className}>{label}</span>
}
