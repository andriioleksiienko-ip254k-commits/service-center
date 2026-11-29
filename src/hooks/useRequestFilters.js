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

export { REQUEST_SORTS, RATING_FILTERS, REVIEW_FILTERS }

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
    setQuery: (value) => setParameter('q', value, '', true),
    setService: (value) => setParameter('service', value, 'all'),
    setSort: (value) => setParameter('sort', value, 'service'),
    setReview,
    setRating: (value) => setParameter('rating', value, 'all'),
    setTechnician: (value) => setParameter('technician', value, 'all'),
    resetFilters,
  }
}
