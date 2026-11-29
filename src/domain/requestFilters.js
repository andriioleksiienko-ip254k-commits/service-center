import { serviceIdsOf } from './requestValidation.js'
import { matchesTechnician, readTechnicianFilter } from './statusHistory.js'

export const REQUEST_SORTS = ['service', 'cost-asc', 'cost-desc', 'rating-desc', 'rating-asc', 'unread-first']
export const REVIEW_FILTERS = ['all', 'with', 'without']
export const RATING_FILTERS = ['all', '1', '2', '3', '4', '5']

export function readRequestParams(raw, items, technicians = null) {
  const service = items.some((item) => item.id === raw.service) ? raw.service : 'all'
  const review = REVIEW_FILTERS.includes(raw.review) ? raw.review : 'all'
  const rating = review !== 'without' && RATING_FILTERS.includes(raw.rating) ? raw.rating : 'all'
  const sort = REQUEST_SORTS.includes(raw.sort) ? raw.sort : 'service'
  const technician = readTechnicianFilter(raw.technician, technicians)
  return { query: raw.query ?? '', service, review, rating, sort, technician }
}

function compareRequests(a, b, sort, names) {
  if (sort === 'rating-desc' || sort === 'rating-asc') {
    const ratingA = a.review?.rating
    const ratingB = b.review?.rating
    if (ratingA === undefined || ratingB === undefined) {
      return (ratingA === undefined) - (ratingB === undefined)
    }
    return sort === 'rating-desc' ? ratingB - ratingA : ratingA - ratingB
  }

  let order = 0
  if (sort === 'cost-asc') order = a.maxCost - b.maxCost
  else if (sort === 'cost-desc') order = b.maxCost - a.maxCost
  else {
    const nameA = names.get(serviceIdsOf(a)[0])
    const nameB = names.get(serviceIdsOf(b)[0])
    if (nameA === undefined || nameB === undefined) {
      order = (nameA === undefined) - (nameB === undefined)
    } else {
      order = nameA.localeCompare(nameB, 'uk')
    }
  }
  return order || a.id.localeCompare(b.id)
}

export function newestFirst(a, b) {
  const byDate = (b.createdAt || '').localeCompare(a.createdAt || '')
  return byDate || requestNumber(b.id) - requestNumber(a.id)
}

function requestNumber(id) {
  const match = /^req-(\d+)$/.exec(id)
  return match ? Number(match[1]) : 0
}

export function filterRequests(requests, items, params, { unreadIds = new Set(), currentUserId = '' } = {}) {
  const { query, service, review, rating, sort, technician = 'all' } = params
  const names = new Map(items.map((item) => [item.id, item.name]))
  const normalizedQuery = query.trim().toLocaleLowerCase('uk')

  const visible = requests.filter((request) => {
    const ids = serviceIdsOf(request)
    const text = [
      request.id,
      ...ids.map((id) => names.get(id) ?? ''),
      request.deviceType,
      request.brand,
      request.model,
      request.problem,
    ].join(' ').toLocaleLowerCase('uk')
    const matchesService = service === 'all' || ids.includes(service)
    const hasReview = Boolean(request.review)
    const matchesReview = review === 'all' || (review === 'with' ? hasReview : !hasReview)
    const matchesRating = rating === 'all' || request.review?.rating === Number(rating)
    return text.includes(normalizedQuery) && matchesService && matchesReview && matchesRating
      && matchesTechnician(request, technician, currentUserId)
  })

  if (sort === 'unread-first') {
    return visible.sort((a, b) => (
      (unreadIds.has(b.id) - unreadIds.has(a.id)) || compareRequests(a, b, 'service', names)
    ))
  }
  return visible.sort((a, b) => compareRequests(a, b, sort, names))
}
