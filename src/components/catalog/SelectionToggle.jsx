import AppButton from '../ui/AppButton.jsx'

export default function SelectionToggle({ item, selected, onAdd, onRemove, className = '' }) {
  if (selected) {
    return (
      <AppButton variant="secondary" className={className} onClick={() => onRemove(item.id)}>
        Прибрати із заявки<span className="visually-hidden"> «{item.name}»</span>
      </AppButton>
    )
  }

  if (!item.available) {
    const noteId = `unavailable-note-${item.id}`
    return (
      <div className="selection-disabled">
        <AppButton className={className} disabled aria-describedby={noteId}>
          Додати до заявки<span className="visually-hidden"> «{item.name}»</span>
        </AppButton>
        <p id={noteId} className="field-hint">Послуга тимчасово недоступна для замовлення.</p>
      </div>
    )
  }

  return (
    <AppButton className={className} onClick={() => onAdd(item.id)}>
      Додати до заявки<span className="visually-hidden"> «{item.name}»</span>
    </AppButton>
  )
}
