import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from './App.jsx'
import { ServiceError } from './services/ServiceError.js'
import { deferred, seedSelection } from './test/renderWithProviders.jsx'

// Л 8: інтеграційні перевірки. Справжні маршрути App, AppLayout, провайдери,
// RequireRole, сторінки й requestService/authService (з обгорткою сесії);
// підмінено лише API-адаптери — без мережі й сервера.
const { api, auth } = vi.hoisted(() => ({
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
}))
vi.mock('./services/apiRequestService.js', () => ({ createApiRequestService: () => api }))
vi.mock('./services/apiAuthService.js', () => ({ apiAuthService: auth }))

const technician = { id: 'tech-1', name: 'Олег Майстренко', email: 'master1@fixit.local', phone: '', role: 'technician' }
const customer = { id: 'usr-1', name: 'Марта', email: 'marta@test.ua', phone: '+380 67 777 11 22', role: 'customer' }

const record = (id, extra = {}) => ({
  id,
  serviceIds: ['srv-001', 'srv-005'],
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
  ...extra,
})

function renderApp(route, user) {
  auth.getCurrentUser.mockResolvedValue(user)
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  Object.values(auth).forEach((fn) => fn.mockReset())
  api.getTechnicians.mockResolvedValue([])
})

describe('розділ майстра /requests', () => {
  test('loading → список з даними сервісу', async () => {
    const pending = deferred()
    api.getAll.mockReturnValue(pending.promise)
    renderApp('/requests', technician)

    expect(await screen.findByText('Завантаження заявок…')).toBeInTheDocument()
    pending.resolve([record('req-004')])
    const row = await screen.findByRole('row', { name: /req-004/ })
    expect(within(row).getByText('Нова')).toBeInTheDocument()
    expect(within(row).getByText('Без оцінки')).toBeInTheDocument()
  })

  test('error → retry → дані', async () => {
    api.getAll
      .mockRejectedValueOnce(new ServiceError('Сервер недоступний.', { code: 'NETWORK' }))
      .mockResolvedValueOnce([record('req-004')])
    const user = userEvent.setup()
    renderApp('/requests', technician)

    expect(await screen.findByText(/Не вдалося завантажити заявки. Сервер недоступний./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Спробувати ще раз' }))
    expect(await screen.findByRole('row', { name: /req-004/ })).toBeInTheDocument()
    expect(api.getAll).toHaveBeenCalledTimes(2)
  })

  test('empty → «Заявок ще немає»', async () => {
    api.getAll.mockResolvedValue([])
    renderApp('/requests', technician)
    expect(await screen.findByText('Заявок ще немає.')).toBeInTheDocument()
  })

  test('успішний запис: зміна статусу оновлює деталі й список', async () => {
    api.getAll.mockResolvedValue([record('req-004')])
    api.updateStatus.mockImplementation(async (id, status) => record(id, { status }))
    const user = userEvent.setup()
    renderApp('/requests/req-004', technician)

    await user.selectOptions(await screen.findByLabelText('Змінити статус'), 'in_progress')
    await user.click(screen.getByRole('button', { name: 'Зберегти статус' }))

    expect(await screen.findByText('Статус заявки оновлено')).toBeInTheDocument()
    expect(api.updateStatus).toHaveBeenCalledWith('req-004', 'in_progress', '')
    const heading = screen.getByRole('heading', { name: 'Заявка req-004' }).parentElement
    expect(within(heading).getByText('У роботі')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: '← До всіх заявок' }))
    const row = await screen.findByRole('row', { name: /req-004/ })
    expect(within(row).getByText('У роботі')).toBeInTheDocument()
  })

  test('невідомий запис і невідомі адреси', async () => {
    api.getAll.mockResolvedValue([record('req-004')])
    renderApp('/requests/req-999', technician)
    expect(await screen.findByRole('heading', { name: 'Заявку не знайдено' })).toBeInTheDocument()
  })

  test('гість на /requests переходить до входу', async () => {
    renderApp('/requests', null)
    expect(await screen.findByRole('heading', { name: 'Вхід' })).toBeInTheDocument()
    expect(api.getAll).not.toHaveBeenCalled()
  })
})

describe('інші маршрути', () => {
  test('невідомий маршрут → 404, невідома послуга → «Послугу не знайдено»', async () => {
    renderApp('/nope', null)
    expect(await screen.findByRole('heading', { name: '404: сторінку не знайдено' })).toBeInTheDocument()
  })

  test('невідома послуга', async () => {
    renderApp('/services/srv-999', null)
    expect(await screen.findByRole('heading', { name: 'Послугу не знайдено' })).toBeInTheDocument()
  })

  test('клієнт: оформлення через справжній маршрут /repair-request → номер заявки', async () => {
    seedSelection(['srv-001'], { deviceType: 'Ноутбук', brand: 'HP', model: '', problem: 'Гріється під навантаженням.', maxCost: '900' })
    api.create.mockResolvedValue(record('req-005', { serviceIds: ['srv-001'] }))
    const user = userEvent.setup()
    renderApp('/repair-request', customer)

    await user.click(await screen.findByRole('button', { name: 'Надіслати заявку' }))
    expect(await screen.findByRole('heading', { name: 'Заявку прийнято' })).toBeInTheDocument()
    expect(screen.getByText('req-005')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Оформити заявку (0)' })).toBeInTheDocument()
  })

  test('профіль клієнта: loading → empty «У вас ще немає заявок»', async () => {
    const pending = deferred()
    api.getMine.mockReturnValue(pending.promise)
    renderApp('/profile', customer)
    expect(await screen.findByText('Завантаження заявок…')).toBeInTheDocument()
    pending.resolve([])
    expect(await screen.findByText('У вас ще немає заявок')).toBeInTheDocument()
  })

  test('профіль клієнта: error → retry → розкрита перша заявка', async () => {
    api.getMine
      .mockRejectedValueOnce(new ServiceError('Сервер недоступний.', { code: 'NETWORK' }))
      .mockResolvedValueOnce([record('req-006', { status: 'needs_clarification' }), record('req-004')])
    const user = userEvent.setup()
    renderApp('/profile', customer)
    await user.click(await screen.findByRole('button', { name: 'Спробувати ще раз' }))
    const toggles = await screen.findAllByRole('button', { expanded: true })
    expect(toggles).toHaveLength(1)
    expect(toggles[0]).toHaveTextContent('Заявка req-006')
    expect(screen.getByText('Під час роботи виникли додаткові труднощі. Потрібна ваша консультація')).toBeInTheDocument()
  })

  test('майстер на /profile переходить до своїх заявок', async () => {
    api.getAll.mockResolvedValue([])
    renderApp('/profile', technician)
    await waitFor(() => expect(screen.getByText('Заявок ще немає.')).toBeInTheDocument())
  })
})

// Дефект A (знайдено в Л 8): після «Вийти» вибрані послуги й поля чернетки лишалися
// у вкладці й діставалися наступному користувачеві.
describe('дефект A: вихід очищує чернетку попереднього користувача', () => {
  test('після «Вийти» у шапці 0 послуг, sessionStorage очищено', async () => {
    seedSelection(['srv-001'], { deviceType: '', brand: 'Приватне', model: '', problem: '', maxCost: '' })
    auth.logout.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderApp('/', customer)

    expect(await screen.findByRole('link', { name: 'Оформити заявку (1)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Вийти' }))
    expect(await screen.findByRole('link', { name: 'Оформити заявку (0)' })).toBeInTheDocument()
    const stored = JSON.parse(sessionStorage.getItem('fixit-service.selection.v1'))
    expect(stored).toMatchObject({ selectedIds: [], draft: { brand: '' } })
  })
})

// Дефект B (знайдено в Л 8): коли серверна сесія завершилася (перезапуск Express,
// минув строк cookie), шапка показувала ім'я, а кожна дія відповідала «Увійдіть».
describe('дефект B: відповідь 401 переводить до входу без втрати чернетки', () => {
  test('клієнт надсилає заявку після завершення сесії', async () => {
    seedSelection(['srv-001'], { deviceType: 'Ноутбук', brand: 'HP', model: '', problem: 'Гріється під навантаженням.', maxCost: '900' })
    api.create.mockRejectedValue(new ServiceError('Увійдіть, щоб продовжити.', { code: 'HTTP', status: 401 }))
    const user = userEvent.setup()
    renderApp('/repair-request', customer)

    await user.click(await screen.findByRole('button', { name: 'Надіслати заявку' }))
    expect(await screen.findByRole('heading', { name: 'Вхід' })).toBeInTheDocument()
    expect(screen.getByText('Сесія завершилася. Увійдіть знову — введені дані збережено.')).toBeInTheDocument()
    expect(screen.queryByText('Марта')).not.toBeInTheDocument()
    const stored = JSON.parse(sessionStorage.getItem('fixit-service.selection.v1'))
    expect(stored).toMatchObject({ selectedIds: ['srv-001'], draft: { brand: 'HP' } })
  })

  test('майстер: 401 під час читання списку → сторінка входу', async () => {
    api.getAll.mockRejectedValue(new ServiceError('Увійдіть, щоб продовжити.', { code: 'HTTP', status: 401 }))
    renderApp('/requests', technician)
    expect(await screen.findByRole('heading', { name: 'Вхід' })).toBeInTheDocument()
  })
})

describe('виправлення A не зачіпає вибір гостя', () => {
  test('гість вибрав послугу → увійшов → повертається до чернетки з тією самою послугою', async () => {
    seedSelection(['srv-009'])
    auth.login.mockResolvedValue(customer)
    const user = userEvent.setup()
    renderApp('/repair-request', null)

    await user.type(await screen.findByLabelText('Електронна пошта або телефон'), 'marta@test.ua')
    await user.type(screen.getByLabelText('Пароль'), 'password1')
    await user.click(screen.getByRole('button', { name: 'Увійти' }))

    expect(await screen.findByRole('heading', { name: 'Оформлення заявки' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Встановлення SSD' })).toBeInTheDocument()
  })
})

describe('Л 8: таблиця показує заявки частинами', () => {
  test('перші 50 із 120, «Показати ще» додає наступні, нові умови знову з 50', async () => {
    const many = Array.from({ length: 120 }, (_, i) => record(`req-${String(i + 1).padStart(3, '0')}`))
    api.getAll.mockResolvedValue(many)
    const user = userEvent.setup()
    renderApp('/requests', technician)

    await screen.findByText('Відображено 50 із 120 знайдених заявок.')
    expect(screen.getAllByRole('row')).toHaveLength(51) // + рядок заголовка
    await user.click(screen.getByRole('button', { name: 'Показати ще 50' }))
    expect(screen.getAllByRole('row')).toHaveLength(101)
    await user.click(screen.getByRole('button', { name: 'Показати ще 20' }))
    expect(screen.getAllByRole('row')).toHaveLength(121)
    expect(screen.queryByText(/Відображено/)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Пошук у заявках'), 'req-1') // req-100 … req-120
    const matched = many.filter((r) => r.id.includes('req-1')).length
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(matched + 1))
    expect(screen.queryByText(/Відображено/)).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Пошук у заявках'))
    expect(await screen.findByText('Відображено 50 із 120 знайдених заявок.')).toBeInTheDocument()
  })
})
