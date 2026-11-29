import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import App from '../../src/App.jsx'
import { ServiceError } from '../../src/services/ServiceError.js'
import { deferred } from '../helpers/renderWithProviders.jsx'

const { api, auth, chat } = vi.hoisted(() => ({
  api: {
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    updateStatus: vi.fn(),
    getMine: vi.fn(),
    addReview: vi.fn(),
    assign: vi.fn(),
    getTechnicians: vi.fn(),
  },
  auth: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
  },
  chat: {
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
    markRead: vi.fn(),
    getNotifications: vi.fn(),
  },
}))
vi.mock('../../src/services/apiRequestService.js', () => ({ createApiRequestService: () => api }))
vi.mock('../../src/services/apiAuthService.js', () => ({ apiAuthService: auth }))
vi.mock('../../src/services/chatService.js', () => ({ chatEnabled: true, chatService: chat }))

const technician = { id: 'tech-1', name: 'Олег Майстренко', email: 'master1@fixit.local', phone: '', role: 'technician' }
const customer = { id: 'usr-1', name: 'Марта', email: 'marta@test.ua', phone: '+380 67 777 11 22', role: 'customer' }

const record = (id, extra = {}) => ({
  id,
  serviceIds: ['srv-001'],
  deviceType: 'Ноутбук',
  brand: 'Lenovo',
  model: '',
  problem: 'Гріється й швидко сідає батарея.',
  maxCost: 1500,
  customerName: 'Марта',
  customerEmail: 'marta@test.ua',
  customerPhone: '',
  status: 'new',
  customerId: 'usr-1',
  createdAt: '2026-11-20T20:00:00.000Z',
  review: null,
  chat: { total: 0, unread: 0, lastUnreadAt: '', lastUnreadText: '' },
  ...extra,
})

const message = (id, extra = {}) => ({
  id,
  authorId: 'tech-1',
  authorName: 'Олег Майстренко',
  authorRole: 'technician',
  own: false,
  text: 'Чи погоджуєтеся на заміну батареї?',
  createdAt: '2026-11-21T10:00:00.000Z',
  ...extra,
})

const noNotifications = { items: [], unreadTotal: 0 }

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

function renderApp(route, user) {
  auth.getCurrentUser.mockResolvedValue(user)
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  ;[api, auth, chat].forEach((group) => Object.values(group).forEach((fn) => fn.mockReset()))
  chat.getNotifications.mockResolvedValue(noNotifications)
  chat.getMessages.mockResolvedValue({ requestId: 'req-004', status: 'new', messages: [], lastReadId: null })
  chat.markRead.mockResolvedValue({ chat: {} })
  api.getTechnicians.mockResolvedValue([])
})

describe('статус «Потребує уточнення»', () => {
  test('без пояснення не зберігається; статус і текст ідуть одним запитом', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004')])
    api.getById.mockResolvedValue(record('req-004'))
    api.updateStatus.mockResolvedValue(record('req-004', { status: 'needs_clarification' }))
    renderApp('/requests/req-004', technician)

    await user.selectOptions(await screen.findByLabelText('Змінити статус'), 'needs_clarification')
    const field = screen.getByLabelText(/Що потрібно уточнити\?/)
    await user.click(screen.getByRole('button', { name: 'Зберегти статус' }))
    expect(await screen.findByText('Напишіть, що потрібно уточнити.')).toBeInTheDocument()
    expect(field).toHaveFocus()
    expect(api.updateStatus).not.toHaveBeenCalled()

    await user.type(field, 'Яка модель зарядного?')
    await user.click(screen.getByRole('button', { name: 'Зберегти статус' }))
    await waitFor(() => expect(api.updateStatus).toHaveBeenCalledWith('req-004', 'needs_clarification', 'Яка модель зарядного?'))
    expect(api.updateStatus).toHaveBeenCalledTimes(1)
  })

  test('помилка збереження → текст лишається у формі', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004')])
    api.getById.mockResolvedValue(record('req-004'))
    api.updateStatus.mockRejectedValue(new ServiceError('Сервер недоступний. Спробуйте пізніше.', { code: 'network' }))
    renderApp('/requests/req-004', technician)

    await user.selectOptions(await screen.findByLabelText('Змінити статус'), 'needs_clarification')
    await user.type(screen.getByLabelText(/Що потрібно уточнити\?/), 'Яка модель?')
    await user.click(screen.getByRole('button', { name: 'Зберегти статус' }))
    expect(await screen.findByText(/Сервер недоступний/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Що потрібно уточнити\?/)).toHaveValue('Яка модель?')
  })
})

describe('панель чату', () => {
  test('відкривається зі списку без зміни адреси; надсилання; Escape повертає фокус', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004', { status: 'needs_clarification' })])
    chat.getMessages.mockResolvedValue({ requestId: 'req-004', status: 'needs_clarification', messages: [message('m1')], lastReadId: null })
    const pending = deferred()
    chat.sendMessage.mockReturnValue(pending.promise)
    renderApp('/requests?sort=unread-first', technician)

    const row = await screen.findByRole('row', { name: /req-004/ })
    const opener = within(row).getByRole('button', { name: /Чат за заявкою req-004/ })
    await user.click(opener)

    const dialog = await screen.findByRole('dialog', { name: 'Чат за заявкою №req-004' })
    expect(await within(dialog).findByText('Чи погоджуєтеся на заміну батареї?')).toBeInTheDocument()
    expect(within(dialog).getByText('Потребує уточнення')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/requests?sort=unread-first')

    const input = within(dialog).getByLabelText('Повідомлення')
    await user.type(input, 'Уточнюю в постачальника.')
    await user.click(within(dialog).getByRole('button', { name: 'Надіслати' }))
    expect(within(dialog).getByRole('button', { name: 'Надсилання…' })).toBeDisabled()
    pending.resolve({ message: message('m2', { own: true, text: 'Уточнюю в постачальника.' }) })
    expect(await within(dialog).findByText('Уточнюю в постачальника.')).toBeInTheDocument()
    expect(input).toHaveValue('')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(opener).toHaveFocus()
    expect(screen.getByTestId('location')).toHaveTextContent('/requests?sort=unread-first')
  })

  test('помилка надсилання → текст лишається, повідомлення про помилку', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004')])
    chat.sendMessage.mockRejectedValue(new ServiceError('Сервер недоступний. Спробуйте пізніше.', { code: 'network' }))
    renderApp('/requests', technician)

    await user.click(await screen.findByRole('button', { name: /Чат за заявкою req-004/ }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText(/Повідомлень ще немає/)).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Повідомлення'), 'Добрий день')
    await user.click(within(dialog).getByRole('button', { name: 'Надіслати' }))
    expect(await within(dialog).findByText(/Сервер недоступний/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Повідомлення')).toHaveValue('Добрий день')
  })
})

describe('оновлення чату', () => {
  test('кнопка «Оновити» підтягує нові повідомлення без закриття панелі', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004', { status: 'needs_clarification' })])
    chat.getMessages.mockResolvedValue({ requestId: 'req-004', status: 'needs_clarification', messages: [message('m1')], lastReadId: null })
    renderApp('/requests', technician)

    await user.click(await screen.findByRole('button', { name: /Чат за заявкою req-004/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Чат за заявкою №req-004' })
    expect(await within(dialog).findByText('Чи погоджуєтеся на заміну батареї?')).toBeInTheDocument()
    expect(within(dialog).getByText(/Оновлюється автоматично кожні 10 с · оновлено о/)).toBeInTheDocument()

    const pending = deferred()
    chat.getMessages.mockReturnValueOnce(pending.promise)
    await user.click(within(dialog).getByRole('button', { name: '⟳ Оновити' }))
    expect(within(dialog).getByRole('button', { name: 'Оновлення…' })).toBeDisabled()
    pending.resolve({
      requestId: 'req-004', status: 'in_progress', lastReadId: null,
      messages: [message('m1'), message('m2', { authorId: 'usr-1', authorName: 'Марта', authorRole: 'customer', text: 'Так, міняйте.' })],
    })
    expect(await within(dialog).findByText('Так, міняйте.')).toBeInTheDocument()
    expect(within(dialog).getByText('У роботі')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '⟳ Оновити' })).toBeEnabled()
  })

  test('автоматичне оновлення кожні 10 секунд, поки панель відкрита', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      api.getAll.mockResolvedValue([record('req-004')])
      renderApp('/requests', technician)
      await user.click(await screen.findByRole('button', { name: /Чат за заявкою req-004/ }))
      await screen.findByRole('dialog')
      await waitFor(() => expect(chat.getMessages).toHaveBeenCalledTimes(1))
      chat.getMessages.mockResolvedValue({ requestId: 'req-004', status: 'new', lastReadId: null, messages: [message('m9', { text: 'Нове з таймера' })] })
      await vi.advanceTimersByTimeAsync(10_000)
      expect(await screen.findByText('Нове з таймера')).toBeInTheDocument()
      expect(chat.getMessages).toHaveBeenCalledTimes(2)

      await user.click(screen.getByRole('button', { name: 'Закрити чат' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await vi.advanceTimersByTimeAsync(30_000)
      expect(chat.getMessages).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('сповіщення', () => {
  test('дзвіночок і кружечок беруть одні дані; пункт відкриває чат; прочитане зникає', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-002'), record('req-004')])
    const unread = { items: [{ requestId: 'req-004', status: 'needs_clarification', unread: 1, lastUnreadAt: '2026-11-21T10:05:00.000Z', excerpt: 'Так, погоджуюся.' }], unreadTotal: 1 }
    chat.getNotifications.mockResolvedValue(unread)
    chat.getMessages.mockResolvedValue({
      requestId: 'req-004', status: 'needs_clarification', lastReadId: null,
      messages: [message('m2', { authorId: 'usr-1', authorName: 'Марта', authorRole: 'customer', text: 'Так, погоджуюся.' })],
    })
    renderApp('/requests?sort=unread-first', technician)

    const bell = await screen.findByRole('button', { name: 'Сповіщення: непрочитаних повідомлень 1' })
    const row = await screen.findByRole('row', { name: /req-004/ })
    expect(within(row).getByRole('button', { name: /непрочитані повідомлення: 1/ })).toBeInTheDocument()
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('req-004')

    await user.click(bell)
    chat.getNotifications.mockResolvedValue(noNotifications)
    await user.click(screen.getByRole('button', { name: /Заявка req-004/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Чат за заявкою №req-004' })
    expect(await within(dialog).findByText('Так, погоджуюся.')).toBeInTheDocument()
    await waitFor(() => expect(chat.markRead).toHaveBeenCalledWith('req-004', 'm2'))
    expect(await screen.findByRole('button', { name: 'Сповіщення' })).toBeInTheDocument()
    expect(within(row).queryByText(/непрочитані повідомлення/)).not.toBeInTheDocument()
  })
})

describe('профіль: «Оновити заявки»', () => {
  test('оновлює статус без перезавантаження, зберігає розкриту картку й незбережені зміни', async () => {
    const user = userEvent.setup()
    api.getMine.mockResolvedValueOnce([record('req-005'), record('req-004')])
    renderApp('/profile', customer)

    const second = await screen.findByRole('button', { name: /Заявка req-004/ })
    await user.click(second)
    expect(second).toHaveAttribute('aria-expanded', 'true')
    const name = screen.getByLabelText('Ім’я')
    await user.clear(name)
    await user.type(name, 'Марта Н.')

    const pending = deferred()
    api.getMine.mockReturnValueOnce(pending.promise)
    chat.getNotifications.mockResolvedValue({ items: [{ requestId: 'req-004', status: 'needs_clarification', unread: 1, lastUnreadAt: '2026-11-21T10:00:00.000Z', excerpt: 'Яка модель?' }], unreadTotal: 1 })
    await user.click(screen.getByRole('button', { name: 'Оновити заявки' }))
    expect(screen.getByRole('button', { name: 'Оновлення…' })).toBeDisabled()
    pending.resolve([
      record('req-005'),
      record('req-004', { status: 'needs_clarification', chat: { total: 1, unread: 1, lastUnreadAt: '', lastUnreadText: '' } }),
    ])

    const card = await screen.findByRole('button', { name: /Заявка req-004.*нові повідомлення від майстра/ })
    expect(card).toHaveAttribute('aria-expanded', 'true')
    expect(name).toHaveValue('Марта Н.')
    expect(screen.getAllByText('Потребує уточнення').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Чат за заявкою req-004/ })).toBeInTheDocument()
  })

  test('помилка оновлення → попередній список і повідомлення', async () => {
    const user = userEvent.setup()
    api.getMine.mockResolvedValueOnce([record('req-004')])
    renderApp('/profile', customer)

    expect(await screen.findByRole('button', { name: /Заявка req-004/ })).toBeInTheDocument()
    api.getMine.mockRejectedValueOnce(new ServiceError('Сервер недоступний.', { code: 'network' }))
    await user.click(screen.getByRole('button', { name: 'Оновити заявки' }))
    expect(await screen.findByText('Не вдалося оновити заявки. Спробуйте ще раз')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Заявка req-004/ })).toBeInTheDocument()
  })
})
