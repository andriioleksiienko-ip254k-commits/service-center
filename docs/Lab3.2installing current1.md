# Встановлення поточного стану (Л 3.2, завдання 2–4)

## 1. Файли з архіву

Скопіюйте вміст архіву в корінь проєкту `service-center` (поруч із `package.json`). Наявні файли не замінюються, лише додаються:

- `.env.example`
- `src/services/ServiceError.js`
- `src/services/requestContract.js`
- `src/services/mockRequestService.js`
- `src/services/apiRequestService.js`
- `src/services/requestService.js`
- `docs/Lab3.2 changes.md`, `docs/Lab3.2installing current.md`

`package.json` не змінювався, нових залежностей немає. `.env.local` у Git не потрапляє (правило `*.local` у `.gitignore`).

## 2. Встановлення та запуск

| Дія | Нативно | Docker |
|---|---|---|
| Встановлення | `npm install` | `docker compose build`, потім `docker compose run --rm web npm install` |
| Dev-сервер | `npm run dev` → http://localhost:5173 | `docker compose up` → http://localhost:5173 |
| Лінтер | `npm run lint` | `docker compose run --rm web npm run lint` |
| Збірка | `npm run build` | `docker compose run --rm web npm run build` |

Без `.env.local` використовується режим `mock`.

## 3. Вибір режиму

```powershell
copy .env.example .env.local
```

- `VITE_DATA_SOURCE=mock` – локальний mock (за замовчуванням), дані в `localStorage` цього браузера, ключ `fixit-service.requests.v1`.
- `VITE_DATA_SOURCE=api` і `VITE_API_BASE_URL=http://.../api` – лише якщо вже запущено сумісний сервіс (`GET/POST /requests`, `GET/PUT/DELETE /requests/:id`). Адреса має бути доступна браузеру (не імені контейнера Docker).

Після зміни `.env.local` перезапустіть `npm run dev` (для збірки – повторіть `npm run build`).

## 4. Перевірка mock у консолі браузера

Сторінки ще не підключені до сервісу (крок 5), тому mock перевіряється з DevTools → Console на відкритому `npm run dev`:

```js
const { requestService, dataSource } = await import('/src/services/requestService.js')
dataSource                                   // 'mock'
await requestService.getAll()                // ~0,6 с, req-001…req-003
await requestService.getById('req-999')      // ServiceError NOT_FOUND
const r = await requestService.create({ serviceId: 'srv-003', deviceType: 'Ноутбук', brand: 'Dell', model: '', problem: 'Не встановлюється оновлення', maxCost: 450 })
await requestService.update(r.id, { serviceId: 'srv-003', deviceType: 'Ноутбук', brand: 'Dell', model: 'XPS', problem: 'Не встановлюється оновлення', maxCost: 900 })
failNextMockRequest('delete')                // одноразова відмова
await requestService.delete(r.id)            // ServiceError MOCK_FAILURE, запис лишився
await requestService.delete(r.id)            // успіх (undefined)
```

Скинути дані mock: DevTools → Application → Local Storage → видалити лише ключ `fixit-service.requests.v1` (не `localStorage.clear()`).

## 5. Перевірка API-режиму

- Без сервера: `VITE_DATA_SOURCE=api`, `VITE_API_BASE_URL=http://localhost:3000/api` → `getAll()` у консолі дає `ServiceError NETWORK`; без адреси – `CONFIG` під час імпорту. Інтерфейс при цьому працює.
- Із сумісним сервісом: виконайте ті самі виклики й перевірте в Network URL, метод, статус і тіло.

## 6. Git

```powershell
git switch -c lab-3-2-services
git add .env.example src/services docs
git commit -m "Lab3.2 Part 1: request service contract, mock and API adapters"
```
