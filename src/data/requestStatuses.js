// Л 5: статуси заявки — єдиний список для позначок у таблиці й вибору в деталях.
// У заявці зберігається лише короткий код (status), назву беремо звідси.
// tone — колір позначки в CSS (.status-badge-<tone>); назва завжди пишеться текстом.
// Л 6: clientMessage — пояснення для клієнта під шкалою прогресу в профілі.
export const REQUEST_STATUSES = [
  { code: 'new', label: 'Нова', tone: 'neutral', clientMessage: 'Ваша заявка очікує підтвердження майстром' },
  { code: 'accepted', label: 'Прийнята', tone: 'info', clientMessage: 'Очікуємо техніку від вас' },
  {
    code: 'device_received',
    label: 'Техніку отримано',
    tone: 'info',
    clientMessage: 'Ми отримали вашу техніку. Майстер розпочне діагностику або ремонт',
  },
  { code: 'in_progress', label: 'У роботі', tone: 'info', clientMessage: 'Майстри вже працюють над вашою заявкою' },
  {
    code: 'needs_clarification',
    label: 'Потребує уточнення',
    tone: 'warning',
    clientMessage: 'Під час роботи виникли додаткові труднощі. Потрібна ваша консультація',
  },
  { code: 'completed', label: 'Ремонт завершено', tone: 'success', clientMessage: 'Ваша техніка готова й очікує на вас' },
  { code: 'paid', label: 'Оплачена', tone: 'success', clientMessage: 'Успішно оплачено. Замовлення виконано' },
]

// Л 6: основний перебіг ремонту для шкали прогресу (без «Потребує уточнення»).
// «Потребує уточнення» — відгалуження від етапу «У роботі».
export const PROGRESS_STEPS = [
  { code: 'new', label: 'Очікує підтвердження' },
  { code: 'accepted', label: 'Прийнята' },
  { code: 'device_received', label: 'Техніку отримано' },
  { code: 'in_progress', label: 'У роботі' },
  { code: 'completed', label: 'Ремонт завершено' },
  { code: 'paid', label: 'Оплачена' },
]
export const BRANCH_STATUS = 'needs_clarification'
export const BRANCH_FROM = 'in_progress'

// Кожна нова заявка — «Нова»; старі записи без status теж показуються як «Нова»
export const DEFAULT_STATUS = 'new'

export function isRequestStatus(code) {
  return REQUEST_STATUSES.some((status) => status.code === code)
}

// Невідомий або відсутній код -> 'new'
export function normalizeStatus(code) {
  return isRequestStatus(code) ? code : DEFAULT_STATUS
}

export function findStatus(code) {
  return REQUEST_STATUSES.find((status) => status.code === normalizeStatus(code))
}
