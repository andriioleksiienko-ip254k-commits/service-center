import CatalogPage from './CatalogPage.jsx'
import useServiceSelection from '../hooks/useServiceSelection.js'
import useAuth from '../hooks/useAuth.js'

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
