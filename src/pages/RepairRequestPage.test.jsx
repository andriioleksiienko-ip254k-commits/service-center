import { beforeEach, describe, expect, test, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RepairRequestPage from './RepairRequestPage.jsx'
import { requestService } from '../services/requestService.js'
import { ServiceError, SERVER_UNAVAILABLE_MESSAGE } from '../services/ServiceError.js'
import { deferred, readSelection, renderWithSelection, seedSelection } from '../test/renderWithProviders.jsx'

// Справжня сторінка й провайдер; підмінено лише сервіс заявок (без мережі)
vi.mock('../services/requestService.js', () => ({
  dataSource: 'api',
  requestService: { create: vi.fn() },
}))

const fields = () => ({
  device: screen.getByLabelText(/Тип пристрою/),
  brand: screen.getByLabelText(/Виробник/),
  problem: screen.getByLabelText(/Опис несправності/),
  cost: screen.getByLabelText(/максимальна вартість/i),
})

async function fillValid(user) {
  const f = fields()
  await user.type(f.device, 'Ноутбук')
  await user.type(f.brand, 'Lenovo')
  await user.type(f.problem, 'Гріється, батарея тримає 30 хвилин.')
  await user.type(f.cost, '1500')
}

beforeEach(() => {
  requestService.create.mockReset()
  seedSelection(['srv-001', 'srv-005']) // Чищення 500 + Батарея 700 = 1200
})

describe('форма оформлення заявки', () => {
  test('введення оновлює поля й підсумок, а чернетка зберігається у вкладці', async () => {
    const user = userEvent.setup()
    renderWithSelection(<RepairRequestPage />)
    const summary = screen.getByRole('complementary', { name: 'Поточна чернетка' })
    expect(within(summary).getByText('від 1200 грн')).toBeInTheDocument() // орієнтовна сума

    await user.type(fields().brand, 'Lenovo')
    expect(fields().brand).toHaveValue('Lenovo')
    expect(within(summary).getByText('Lenovo')).toBeInTheDocument()
    expect(readSelection().draft.brand).toBe('Lenovo')
  })

  test('некоректна форма: помилки біля полів, фокус на першому полі, сервіс не викликається', async () => {
    const user = userEvent.setup()
    renderWithSelection(<RepairRequestPage />)
    await user.type(fields().cost, '1000') // менше за суму 1200
    await user.click(screen.getByRole('button', { name: 'Надіслати заявку' }))

    expect(screen.getByText(/Укажіть тип пристрою/)).toBeInTheDocument()
    expect(screen.getByText('Вибрані послуги коштують від 1200 грн: укажіть не менше 1200.')).toBeInTheDocument()
    expect(fields().device).toHaveFocus()
    expect(fields().device).toHaveAttribute('aria-invalid', 'true')
    expect(requestService.create).not.toHaveBeenCalled()
  })

  test('очікування: кнопка показує «Збереження…», поля заблоковані; підтвердження лише після успіху', async () => {
    const user = userEvent.setup()
    const pending = deferred()
    requestService.create.mockReturnValue(pending.promise)
    renderWithSelection(<RepairRequestPage />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Надіслати заявку' }))

    expect(screen.getByRole('button', { name: 'Збереження…' })).toBeDisabled()
    expect(fields().brand).toBeDisabled()
    expect(screen.queryByText('Заявку прийнято')).not.toBeInTheDocument()
    expect(requestService.create).toHaveBeenCalledWith(expect.objectContaining({
      serviceIds: ['srv-001', 'srv-005'], brand: 'Lenovo', maxCost: 1500,
    }))

    pending.resolve({ id: 'req-042', serviceIds: ['srv-001', 'srv-005'] })
    expect(await screen.findByRole('heading', { name: 'Заявку прийнято' })).toBeInTheDocument()
    expect(screen.getByText('req-042')).toBeInTheDocument()
    expect(readSelection()).toMatchObject({ selectedIds: [], draft: { brand: '' } }) // чернетку очищено
  })

  test('відмова сервера: зрозуміле повідомлення, поля й вибір послуг не втрачаються', async () => {
    const user = userEvent.setup()
    requestService.create.mockRejectedValue(new ServiceError(SERVER_UNAVAILABLE_MESSAGE, { code: 'NETWORK' }))
    renderWithSelection(<RepairRequestPage />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Надіслати заявку' }))

    expect(await screen.findByText(SERVER_UNAVAILABLE_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByText('Заявку прийнято')).not.toBeInTheDocument()
    expect(fields().brand).toHaveValue('Lenovo')
    expect(fields().brand).toBeEnabled() // можна виправити й надіслати ще раз
    expect(screen.getAllByRole('button', { name: /Прибрати/ })).toHaveLength(2)
    expect(readSelection()).toMatchObject({ selectedIds: ['srv-001', 'srv-005'], draft: { brand: 'Lenovo' } })

    // Повторна спроба після відновлення сервера
    requestService.create.mockResolvedValue({ id: 'req-043', serviceIds: ['srv-001', 'srv-005'] })
    await user.click(screen.getByRole('button', { name: 'Надіслати заявку' }))
    await waitFor(() => expect(screen.getByText('req-043')).toBeInTheDocument())
  })
})
