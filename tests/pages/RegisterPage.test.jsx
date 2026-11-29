import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import RegisterPage from '../../src/pages/RegisterPage.jsx'
import AuthProvider from '../../src/providers/AuthProvider.jsx'
import ServiceSelectionProvider from '../../src/providers/ServiceSelectionProvider.jsx'
import { authService } from '../../src/services/authService.js'
import { ServiceError } from '../../src/services/ServiceError.js'
import { services } from '../../src/data/services.js'

vi.mock('../../src/services/authService.js', () => ({
  authService: {
    getCurrentUser: vi.fn(),
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
  },
}))

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthProvider>
        <ServiceSelectionProvider items={services}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<p>Сторінка входу</p>} />
          </Routes>
        </ServiceSelectionProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

async function fill(user) {
  await user.type(screen.getByLabelText('Ім’я'), 'Анна')
  await user.type(screen.getByLabelText('Електронна пошта'), 'anna@test.ua')
  await user.type(screen.getByLabelText('Номер телефону'), '067 123 45 67')
  await user.type(screen.getByLabelText('Пароль'), 'password1')
  await user.type(screen.getByLabelText('Повторіть пароль'), 'password1')
}

beforeEach(() => {
  authService.getCurrentUser.mockResolvedValue(null)
  authService.register.mockReset()
})

test('порожня форма: помилки біля кожного поля, фокус на першому, запиту немає', async () => {
  const user = userEvent.setup()
  renderRegister()
  await user.click(screen.getByRole('button', { name: 'Зареєструватися' }))
  expect(screen.getByText('Укажіть ім’я.')).toBeInTheDocument()
  expect(screen.getByText('Укажіть номер телефону.')).toBeInTheDocument()
  expect(screen.getByLabelText('Ім’я')).toHaveFocus()
  expect(authService.register).not.toHaveBeenCalled()
})

test('сервер відхиляє зайняту пошту: помилка під полем, введене лишається', async () => {
  const user = userEvent.setup()
  authService.register.mockRejectedValue(new ServiceError('Акаунт із такими даними вже існує.', {
    code: 'VALIDATION', status: 409, errors: { email: 'Ця пошта вже зареєстрована. Увійдіть або вкажіть іншу.' },
  }))
  renderRegister()
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Зареєструватися' }))

  expect(await screen.findByText('Ця пошта вже зареєстрована. Увійдіть або вкажіть іншу.')).toBeInTheDocument()
  expect(screen.getByLabelText('Електронна пошта')).toHaveValue('anna@test.ua')
  expect(screen.getByLabelText('Номер телефону')).toHaveValue('067 123 45 67')
  expect(screen.getByRole('button', { name: 'Зареєструватися' })).toBeEnabled()
})

test('успішна реєстрація відкриває сторінку входу', async () => {
  const user = userEvent.setup()
  authService.register.mockResolvedValue({ id: 'u1', name: 'Анна', email: 'anna@test.ua', role: 'customer' })
  renderRegister()
  await fill(user)
  await user.click(screen.getByRole('button', { name: 'Зареєструватися' }))
  expect(await screen.findByText('Сторінка входу')).toBeInTheDocument()
  expect(authService.register).toHaveBeenCalledWith(expect.objectContaining({ phone: '+380 67 123 45 67' }))
})
