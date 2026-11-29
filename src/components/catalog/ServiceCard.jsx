import { Link } from 'react-router'
import AvailabilityBadge from './AvailabilityBadge.jsx'
import TagList from './TagList.jsx'
import SelectionToggle from './SelectionToggle.jsx'

export default function ServiceCard({ item, selected, canSelect, onAdd, onRemove }) {
  const detailsPath = `/services/${encodeURIComponent(item.id)}`
  const classNames = ['service-card']
  if (selected) classNames.push('service-card-selected')
  if (!item.available) classNames.push('service-card-unavailable')

  return (
    <article className={classNames.join(' ')}>
      <h3>
        <Link to={detailsPath}>{item.name}</Link>
      </h3>
      <TagList tags={item.tags} />
      <p className="service-card-description">{item.description}</p>
      <div className="service-card-meta">
        <p className="price">Від {item.price} грн</p>
        <AvailabilityBadge available={item.available} />
      </div>
      {selected && <p className="selected-label">✓ У заявці</p>}

      <div className="service-card-actions">
        <Link className="app-button app-button-secondary" to={detailsPath}>
          Детальніше<span className="visually-hidden"> про послугу «{item.name}»</span>
        </Link>
        {canSelect && (
          <SelectionToggle item={item} selected={selected} onAdd={onAdd} onRemove={onRemove} />
        )}
      </div>
    </article>
  )
}
