import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import ServiceSelectionProvider, { SELECTION_STORAGE_KEY } from '../providers/ServiceSelectionProvider.jsx'
import { services } from '../data/services.js'

// Л 8: допоміжні функції тестів.

// Чернетка заявки в sessionStorage, як її зберігає ServiceSelectionProvider
export function seedSelection(selectedIds, draft = {}) {
  sessionStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ selectedIds, draft }))
}

export function readSelection() {
  return JSON.parse(sessionStorage.getItem(SELECTION_STORAGE_KEY) ?? 'null')
}

// Компонент усередині роутера й провайдера вибору послуг
export function renderWithSelection(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ServiceSelectionProvider items={services}>{ui}</ServiceSelectionProvider>
    </MemoryRouter>,
  )
}

// Обіцянка, яку тест завершує сам: зручно перевіряти стан «очікування»
export function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
