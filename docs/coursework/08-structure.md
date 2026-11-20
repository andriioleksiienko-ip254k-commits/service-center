# 8. Перегляд структури

Нової архітектури не створено. Прибрано повтори й мертвий код:

| Було | Стало |
|---|---|
| Правило «недоступні послуги» тричі: оформлення заявки, локальний сервіс, сервер | одна функція `unavailableServices` + `quotedNames` у `domain/serviceFilters.js` |
| Сортування «новіші першими» двічі (локальний сервіс, сервер; на сервері без запасного порядку) | `newestFirst` у `domain/requestFilters.js` |
| Текст помилки входу двічі | `LOGIN_ERROR_MESSAGE` у `domain/authValidation.js` |
| Головна мала власну копію «доступні першими» | `availableFirst` з `domain/serviceFilters.js` |
| Фільтри й сортування всередині хуків | чисті функції `filterServices`, `filterRequests`, `readRequestParams`, `progressSteps` |
| `src/components/ServiceCard.jsx` (Л 1) — не імпортувався ніде | видалено (перевірено графом імпортів від `main.jsx`) |
| CSS `.selected-btn`, `.service-id` — не використовувались | видалено |

Джерела стану: користувач — лише `AuthProvider`; вибір послуг — лише `ServiceSelectionProvider`
(+ `sessionStorage`); колекція майстра — лише `RequestsProvider`; «Мої заявки» — локальний стан
`MyRequests` (інша вибірка, `GET /api/requests/mine`). Повторних звернень до сервісу не виявлено:
деталі заявки беруть запис зі знімка провайдера, а не з окремого запиту.
