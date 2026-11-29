import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import ServiceSelectionProvider, { SELECTION_STORAGE_KEY } from '../../src/providers/ServiceSelectionProvider.jsx'
import { services } from '../../src/data/services.js'

export function seedSelection(selectedIds, draft = {}) {
  sessionStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ selectedIds, draft }))
}

export function readSelection() {
  return JSON.parse(sessionStorage.getItem(SELECTION_STORAGE_KEY) ?? 'null')
}

export function renderWithSelection(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ServiceSelectionProvider items={services}>{ui}</ServiceSelectionProvider>
    </MemoryRouter>,
  )
}

export function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
