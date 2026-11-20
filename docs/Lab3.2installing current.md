# Встановлення поточного стану (Л 3.2, завдання 2–7)

## 1. Файли з архіву

Архів містить усі зміни Л 3.2 (частини 1 і 2) відносно коміту `31e979d Lab3.1 Done`. Скопіюйте вміст у корінь проєкту `service-center` (поруч із `package.json`) із заміною. Видаляти нічого не потрібно.

Нові:
- `.env.example`
- `src/services/ServiceError.js`, `requestContract.js`, `mockRequestService.js`, `apiRequestService.js`, `requestService.js`
- `src/components/requests/RequestsGate.jsx`
- `src/hooks/useAliveRef.js`
- `docs/Lab3.2 changes.md`, `docs/Lab3.2installing current.md`

Замінити:
- `src/providers/RequestsProvider.jsx`
- `src/components/layout/AppLayout.jsx`, `src/components/layout/RequestsLayout.jsx`
- `src/components/requests/RequestForm.jsx`, `src/components/requests/RequestTable.jsx`
- `src/hooks/useDeleteRequest.js`
- `src/pages/RequestPage.jsx`, `RequestCreatePage.jsx`, `RequestEditPage.jsx`, `RequestDetailsPage.jsx`, `RequestsPage.jsx`
- `src/index.css`

`package.json` не змінювався, нових залежностей немає. `.env.local` у Git не потрапляє (правило `*.local`).

## 2. Встановлення та запуск

| Дія | Нативно | Docker |
|---|---|---|
| Встановлення | `npm install` | `docker compose build`, потім `docker compose run --rm web npm install` |
| Dev-сервер | `npm run dev` → http://localhost:5173 | `docker compose up` → http://localhost:5173 |
| Лінтер | `npm run lint` | `docker compose run --rm web npm run lint` |
| Збірка | `npm run build` | `docker compose run --rm web npm run build` |
| Preview | `npm run preview` → http://localhost:4173 | — |

Без `.env.local` працює режим `mock`.

## 3. Режими даних

```powershell
copy .env.example .env.local
```

- `VITE_DATA_SOURCE=mock` – основний режим. Заявки зберігаються в `localStorage` цього браузера (ключ `fixit-service.requests.v1`), кожна операція триває ~0,6 с. Початкові заявки `req-001…req-003` з'являються лише при першому запуску.
- `VITE_DATA_SOURCE=api`, `VITE_API_BASE_URL=http://.../api` – лише для вже запущеного сумісного сервісу (`GET/POST /requests`, `GET/PUT/DELETE /requests/:id`). Без сервісу розділ заявок покаже помилку завантаження з кнопкою повтору (інші сторінки працюють); без адреси застосунок не запуститься з помилкою конфігурації.

Після зміни `.env.local` перезапустіть `npm run dev`.

Скинути дані mock: DevTools → Application → Local Storage → видалити лише ключ `fixit-service.requests.v1`.

## 4. Перевірка в інтерфейсі (mock)

1. `/requests` → спершу «Завантаження заявок…», потім таблиця.
2. Створити заявку з каталогу або `/requests/new?serviceId=srv-001` → під час збереження форма заблокована й кнопка «Збереження…», потім деталі `req-004` з повідомленням.
3. Редагувати, видалити зі списку і з деталей: кнопки блокуються на час операції, переходи лише після успіху.
4. Перезавантажити сторінку → створені/змінені дані лишаються.
5. Пошук, фільтр за послугою й сортування працюють після завантаження й зберігаються в URL.

## 5. Перевірка відмов mock (лише `npm run dev`)

У консолі DevTools функція `failNextMockRequest` доступна в режимі розробки й робить одну наступну операцію невдалою:

```js
failNextMockRequest('getAll')   // потім «Оновити дані» → помилка → «Спробувати ще раз»
failNextMockRequest('create')   // потім «Створити заявку» → помилка, введення лишається
failNextMockRequest('update')   // потім «Зберегти зміни» → помилка, введення лишається
failNextMockRequest('delete')   // потім «Видалити» → помилка, запис лишається
```

У `npm run build` / `preview` ця функція не підключається.

## 6. Git

```powershell
git switch -c lab-3-2-services
git add .env.example src docs
git commit -m "Lab3.2: async request service, mock/API adapters, async provider and pages"
```
