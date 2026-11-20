// Л 8: спільне налаштування тестів.
// jest-dom додає зручні перевірки: toBeInTheDocument, toBeDisabled, toHaveValue...
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup() // прибрати відмальовані компоненти
  // Кожен тест починається з чистого сховища (у серверних тестах його немає)
  globalThis.localStorage?.clear()
  globalThis.sessionStorage?.clear()
})
