import CatalogPage from './CatalogPage.jsx'
import useServiceSelection from '../hooks/useServiceSelection.js'
import useAuth from '../hooks/useAuth.js'

// Адаптер: перетворює контексти вибору й автентифікації на явні props сторінки каталогу.
// Майстер заявок не оформлює, тому кнопок вибору не бачить.
export default function CatalogContainer({ items }) {
  const { isSelected, addService, removeService, selectedItems } = useServiceSelection()
  const { user } = useAuth()

  return (
    <CatalogPage
      items={items}
      isSelected={isSelected}
      selectedItems={selectedItems}
      canSelect={user?.role !== 'technician'}
      onAdd={addService}
      onRemove={removeService}
    />
  )
}
