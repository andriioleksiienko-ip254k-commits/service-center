import useRequests from './useRequests.js'
import { servicesOfRequest } from '../domain/requestServices.js'

// Одна процедура видалення для списку й деталей (Л 3.1), тепер асинхронна.
// Підтвердження конкретного запису (номер і послуга), потім операція за id.
// Скасування або поточна операція запису: { ok: false, cancelled: true },
// сервіс не викликається, повідомлення не показується.
export default function useDeleteRequest(items) {
  const { deleteRequest, isMutating } = useRequests()

  return async function deleteWithConfirmation(request) {
    if (isMutating) return { ok: false, cancelled: true }
    const names = servicesOfRequest(request, items).map((entry) => entry.name).join(', ')
    const confirmed = window.confirm(
      `Видалити заявку ${request.id} (${names})? `
      + 'Запис буде вилучено з поточної колекції. Скасувати видалення буде неможливо.',
    )
    if (!confirmed) return { ok: false, cancelled: true }
    return deleteRequest(request.id)
  }
}
