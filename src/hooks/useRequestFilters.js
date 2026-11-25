import { useSearchParams } from 'react-router'
import useChat from './useChat.js'
import useAuth from './useAuth.js'
import useRequests from './useRequests.js'
import {
  REQUEST_SORTS,
  RATING_FILTERS,
  REVIEW_FILTERS,
  filterRequests,
  readRequestParams,
} from '../domain/requestFilters.js'

// Л 8: правила — у src/domain/requestFilters.js (чисті функції, покриті тестами)
export { REQUEST_SORTS, RATING_FILTERS, REVIEW_FILTERS }

// Л 3.1, крок 8: пошук, фільтр і порядок списку заявок у query parameters /requests.
//   q        текст: номер, назва послуги, пристрій, виробник, модель, опис
//   service  id послуги каталогу або відсутній (усі);
//            Л 4: заявка підходить, якщо ця послуга є будь-де в її списку serviceIds
//   review   Л 6: all (за замовчуванням) | with (є оцінка, з коментарем чи без) | without
//   rating   Л 6: all | 1–5 — рівно така оцінка; при review=without завжди all
//   technician Л 10: all (за замовчуванням) | mine | none | id майстра
//   sort     service (за замовчуванням) | cost-asc | cost-desc | rating-desc | rating-asc
//            (за оцінкою: заявки без оцінки завжди внизу, однакові — у поточному порядку)
// Відсутні й невідомі значення означають значення за замовчуванням.
// Стан не дублюється в useState; видимі записи обчислюються з колекції.
export default function useRequestFilters(requests, items) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { technicians } = useRequests()
  const { user } = useAuth()
  const params = readRequestParams({
    query: searchParams.get('q') ?? '',
    service: searchParams.get('service'),
    review: searchParams.get('review'),
    rating: searchParams.get('rating'),
    sort: searchParams.get('sort'),
    technician: searchParams.get('technician'),
  }, items, technicians)
  const { query, service, review, rating, sort, technician } = params
  // Л 9: непрочитані — з тих самих даних, що й дзвіночок і кружечки
  const { unreadIds } = useChat()
  const visibleRequests = filterRequests(requests, items, params, { unreadIds, currentUserId: user?.id ?? '' })

  function setParameter(name, value, defaultValue, replace = false) {
    const next = new URLSearchParams(searchParams)
    if (value === defaultValue || value === '') next.delete(name)
    else next.set(name, value)
    setSearchParams(next, { replace })
  }

  function resetFilters() {
    const next = new URLSearchParams(searchParams)
    next.delete('q')
    next.delete('service')
    next.delete('sort')
    next.delete('review')
    next.delete('rating')
    next.delete('technician')
    setSearchParams(next)
  }

  // «Без відгуку» вимикає й скидає вибір конкретної оцінки
  function setReview(value) {
    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete('review')
    else next.set('review', value)
    if (value === 'without') next.delete('rating')
    setSearchParams(next)
  }

  return {
    query,
    service,
    sort,
    review,
    rating,
    technician,
    technicians: technicians ?? [],
    visibleRequests,
    // Текст: replace, щоб кожна літера не ставала окремим записом історії
    setQuery: (value) => setParameter('q', value, '', true),
    setService: (value) => setParameter('service', value, 'all'),
    setSort: (value) => setParameter('sort', value, 'service'),
    setReview,
    setRating: (value) => setParameter('rating', value, 'all'),
    setTechnician: (value) => setParameter('technician', value, 'all'),
    resetFilters,
  }
}
