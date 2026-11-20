import ServiceCard from './ServiceCard.jsx'
import EmptyState from '../ui/EmptyState.jsx'

// isSelected(id): чи є послуга в спільному списку заявки
// emptyAction: необов'язкова дія для порожнього стану (наприклад, «Скинути фільтри»)
export default function ServiceList({
  items,
  isSelected,
  canSelect = true,
  onAdd,
  onRemove,
  emptyTitle = 'Прайс-лист наразі оновлюється. Завітайте пізніше.',
  emptyAction = null,
}) {
  if (items.length === 0) {
    return <EmptyState title={emptyTitle}>{emptyAction}</EmptyState>
  }

  return (
    <ul className="service-grid">
      {items.map((item) => (
        <li key={item.id}>
          <ServiceCard
            item={item}
            selected={isSelected(item.id)}
            canSelect={canSelect}
            onAdd={onAdd}
            onRemove={onRemove}
          />
        </li>
      ))}
    </ul>
  )
}
