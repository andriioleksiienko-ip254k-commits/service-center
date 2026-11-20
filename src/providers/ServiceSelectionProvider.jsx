import { useEffect, useState } from 'react'
import { ServiceSelectionContext } from '../context/ServiceSelectionContext.js'

// Л 4: один спільний список вибраних послуг для майбутньої заявки
// та чернетка полів форми оформлення.
// sessionStorage: вибір переживає переходи між каталогом, деталями й входом
// і перезавантаження сторінки, але лише в цій вкладці.
export const SELECTION_STORAGE_KEY = 'fixit-service.selection.v1'

const emptyDraft = { deviceType: '', brand: '', model: '', problem: '', maxCost: '' }

function readStored(items) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(SELECTION_STORAGE_KEY) ?? 'null')
    // Лишаємо тільки відомі послуги без повторів
    const ids = Array.isArray(stored?.selectedIds)
      ? stored.selectedIds.filter((id, index, all) => (
        items.some((item) => item.id === id) && all.indexOf(id) === index
      ))
      : []
    const draft = { ...emptyDraft }
    Object.keys(emptyDraft).forEach((field) => {
      if (typeof stored?.draft?.[field] === 'string') draft[field] = stored.draft[field]
    })
    return { selectedIds: ids, draft }
  } catch {
    return { selectedIds: [], draft: { ...emptyDraft } }
  }
}

export default function ServiceSelectionProvider({ items, children }) {
  const [state, setState] = useState(() => readStored(items))
  const { selectedIds, draft } = state

  // Кожна зміна вибору чи чернетки записується в sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Сховище недоступне (приватний режим): вибір працює до закриття сторінки
    }
  }, [state])

  const selectedItems = selectedIds
    .map((id) => items.find((item) => item.id === id))
    .filter(Boolean)

  function isSelected(id) {
    return selectedIds.includes(id)
  }

  // Повторне додавання тієї самої послуги нічого не змінює.
  // Л 5: недоступну послугу до нового замовлення не додаємо.
  // Вже збережена в чернетці недоступна послуга лишається, щоб її можна було побачити й прибрати.
  function addService(id) {
    const item = items.find((entry) => entry.id === id)
    if (!item || !item.available) return
    setState((previous) => (
      previous.selectedIds.includes(id)
        ? previous
        : { ...previous, selectedIds: [...previous.selectedIds, id] }
    ))
  }

  function removeService(id) {
    setState((previous) => ({
      ...previous,
      selectedIds: previous.selectedIds.filter((entry) => entry !== id),
    }))
  }

  function saveDraft(nextDraft) {
    setState((previous) => ({ ...previous, draft: { ...emptyDraft, ...nextDraft } }))
  }

  // Після успішного надсилання: і послуги, і поля форми
  function clearSelection() {
    setState({ selectedIds: [], draft: { ...emptyDraft } })
  }

  const value = {
    selectedIds,
    selectedItems,
    selectedCount: selectedIds.length,
    draft,
    isSelected,
    addService,
    removeService,
    saveDraft,
    clearSelection,
  }

  return (
    <ServiceSelectionContext.Provider value={value}>
      {children}
    </ServiceSelectionContext.Provider>
  )
}
