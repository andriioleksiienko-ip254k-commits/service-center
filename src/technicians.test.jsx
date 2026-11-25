import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import App from './App.jsx'
import { ServiceError } from './services/ServiceError.js'
import { deferred } from './test/renderWithProviders.jsx'

// Л 10: історія статусів, «Взяти в роботу» й фільтр «Майстер». Справжні App, провайдери,
// сторінки й компоненти; підмінено лише адаптери API та chatService.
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
vi.mock('./services/apiRequestService.js', () => ({ createApiRequestService: () => api }))
vi.mock('./services/apiAuthService.js', () => ({ apiAuthService: auth }))
vi.mock('./services/chatService.js', () => ({ chatEnabled: true, chatService: chat }))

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


const technicians = [
  { id: 'tech-1', name: 'Олег Майстренко' },
  { id: 'tech-2', name: 'Ірина Сервісна' },
]
const history = [
  { status: 'new', changedAt: '2026-11-25T08:15:00.000Z' },
  { status: 'accepted', changedAt: '2026-11-25T09:20:00.000Z' },
  { status: 'in_progress', changedAt: '2026-11-26T10:05:00.000Z' },
]

beforeEach(() => {
  api.getTechnicians.mockResolvedValue(technicians)
})

describe('деталі заявки: відповідальний майстер', () => {
  test('«Взяти в роботу» призначає поточного майстра; статус не змінюється', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004', { statusHistory: history.slice(0, 1) })])
    const pending = deferred()
    api.assign.mockReturnValue(pending.promise)
    renderApp('/requests/req-004', technician)

    expect(await screen.findByText('Майстра ще не призначено')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Взяти в роботу' }))
    expect(screen.getByRole('button', { name: 'Призначення…' })).toBeDisabled()
    pending.resolve(record('req-004', { technicianId: 'tech-1', technicianName: 'Олег Майстренко', statusHistory: history.slice(0, 1) }))

    expect(await screen.findByText('Олег Майстренко', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Взяти в роботу' })).not.toBeInTheDocument()
    expect(api.assign).toHaveBeenCalledWith('req-004')
    expect(api.updateStatus).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Змінити статус')).toHaveValue('new')
  })

  test('заявку вже взяв інший майстер → повідомлення й актуальне ім’я', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([record('req-004')])
    api.assign.mockRejectedValue(new ServiceError('Цю заявку вже взяв інший майстер', {
      code: 'CONFLICT',
      status: 409,
      record: record('req-004', { technicianId: 'tech-2', technicianName: 'Ірина Сервісна' }),
    }))
    renderApp('/requests/req-004', technician)

    await user.click(await screen.findByRole('button', { name: 'Взяти в роботу' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Цю заявку вже взяв інший майстер')
    expect(screen.getByText('Ірина Сервісна', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Взяти в роботу' })).not.toBeInTheDocument()
  })

  test('історія статусів під формою: від найдавнішого, українські назви; стара заявка — порожня', async () => {
    api.getAll.mockResolvedValue([record('req-004', { statusHistory: history }), record('req-001', { statusHistory: [] })])
    const view = renderApp('/requests/req-004', technician)

    const block = await screen.findByRole('region', { name: 'Історія статусів' })
    const items = within(block).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('.status-history-label').textContent)).toEqual(['Нова', 'Прийнята', 'У роботі'])
    expect(items[0].querySelector('time')).toHaveAttribute('dateTime', '2026-11-25T08:15:00.000Z')
    view.unmount()

    renderApp('/requests/req-001', technician)
    expect(await screen.findByText('Історія статусів поки порожня')).toBeInTheDocument()
  })
})

describe('список: фільтр «Майстер»', () => {
  test('усі / мої / без майстра / за іменем; адреса; скидання', async () => {
    const user = userEvent.setup()
    api.getAll.mockResolvedValue([
      record('req-001', { technicianId: 'tech-1', technicianName: 'Олег Майстренко' }),
      record('req-002', { technicianId: 'tech-2', technicianName: 'Ірина Сервісна' }),
      record('req-003'),
    ])
    renderApp('/requests', technician)

    const rowIds = () => screen.getAllByRole('row').slice(1).map((row) => row.querySelector('code').textContent)
    await screen.findByRole('row', { name: /req-003/ })
    const select = screen.getByLabelText('Майстер')
    await waitFor(() => expect(within(select).getByRole('option', { name: 'Ірина Сервісна' })).toBeInTheDocument())
    expect(within(screen.getByRole('row', { name: /req-001/ })).getByText('Майстер: Олег Майстренко')).toBeInTheDocument()

    await user.selectOptions(select, 'mine')
    expect(rowIds()).toEqual(['req-001'])
    await user.selectOptions(select, 'none')
    expect(rowIds()).toEqual(['req-003'])
    await user.selectOptions(select, 'tech-2')
    expect(rowIds()).toEqual(['req-002'])
    expect(screen.getByTestId('location')).toHaveTextContent('technician=tech-2')

    await user.click(screen.getByRole('button', { name: 'Скинути умови' }))
    expect(select).toHaveValue('all')
    expect(rowIds()).toHaveLength(3)
  })
})

describe('профіль клієнта', () => {
  test('історія під шкалою й майстер; «Оновити заявки» підтягує нові записи', async () => {
    const user = userEvent.setup()
    api.getMine.mockResolvedValueOnce([record('req-004', { statusHistory: history.slice(0, 1) })])
    renderApp('/profile', customer)

    const card = (await screen.findByRole('button', { name: /Заявка req-004/ })).closest('article')
    expect(within(card).getByText('Майстра ще не призначено')).toBeInTheDocument()
    const block = within(card).getByRole('region', { name: 'Історія статусів' })
    // Блок стоїть одразу після шкали прогресу
    expect(block.previousElementSibling).toHaveClass('progress-steps')
    expect(within(block).getAllByRole('listitem')).toHaveLength(1)

    api.getMine.mockResolvedValueOnce([record('req-004', {
      status: 'in_progress', statusHistory: history, technicianId: 'tech-1', technicianName: 'Олег Майстренко',
    })])
    await user.click(screen.getByRole('button', { name: 'Оновити заявки' }))
    await waitFor(() => expect(within(block).getAllByRole('listitem')).toHaveLength(3))
    expect(within(card).getByText('Олег Майстренко')).toBeInTheDocument()
  })

  test('стара заявка без датованих записів', async () => {
    api.getMine.mockResolvedValueOnce([record('req-001', { statusHistory: [] })])
    renderApp('/profile', customer)
    expect(await screen.findByText('Історія статусів поки порожня')).toBeInTheDocument()
  })
})
