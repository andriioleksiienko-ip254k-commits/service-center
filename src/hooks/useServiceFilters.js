import { useSearchParams } from 'react-router'
import { collectTags, filterServices } from '../domain/serviceFilters.js'

export { collectTags }

export default function useServiceFilters(items) {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const availableOnly = searchParams.get('available') === '1'
  const tags = collectTags(items)

  const selectedTags = searchParams.getAll('tag')
    .filter((tag, index, all) => tags.includes(tag) && all.indexOf(tag) === index)

  const visibleItems = filterServices(items, { query, selectedTags, availableOnly })

  function setQuery(value) {
    const next = new URLSearchParams(searchParams)
    if (value === '') next.delete('q')
    else next.set('q', value)
    setSearchParams(next, { replace: true })
  }

  function setTags(values) {
    const next = new URLSearchParams(searchParams)
    next.delete('tag')
    values.forEach((value) => next.append('tag', value))
    setSearchParams(next)
  }

  function removeTag(value) {
    setTags(selectedTags.filter((tag) => tag !== value))
  }

  function setAvailableOnly(value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('available', '1')
    else next.delete('available')
    setSearchParams(next)
  }

  function resetFilters() {
    const next = new URLSearchParams(searchParams)
    next.delete('q')
    next.delete('tag')
    next.delete('available')
    setSearchParams(next)
  }

  return {
    query,
    setQuery,
    selectedTags,
    setTags,
    removeTag,
    tags,
    availableOnly,
    setAvailableOnly,
    visibleItems,
    resetFilters,
  }
}
