import { useSearchParams } from 'react-router'
import { collectTags, filterServices } from '../domain/serviceFilters.js'

// Л 8: правила фільтрації — у src/domain/serviceFilters.js (чисті функції, покриті тестами)
export { collectTags }

// Л 2.2, крок 6: єдине джерело значень фільтрів — рядок пошуку URL.
// Контракт хука з Л 2.1 збережено ({ query, setQuery, availableOnly,
// setAvailableOnly, visibleItems, resetFilters }) і доповнено тегами:
// { selectedTags, setTags, removeTag, tags }.
//   ?q=<текст>          пошук за назвою (відсутній q означає порожній рядок)
//   ?tag=<тег>&tag=…    Л 4: кілька тегів, правило «є хоча б один обраний тег»;
//                       старе посилання з одним ?tag= працює так само;
//                       невідомі теги та повтори ігноруються
//   ?available=1        лише доступні (будь-яке інше значення: фільтр вимкнено)
// Сторонні параметри зберігаються, але на список не впливають.

export default function useServiceFilters(items) {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const availableOnly = searchParams.get('available') === '1'
  const tags = collectTags(items)

  // Лише відомі теги без повторів, у порядку з адреси
  const selectedTags = searchParams.getAll('tag')
    .filter((tag, index, all) => tags.includes(tag) && all.indexOf(tag) === index)

  // Пошук, теги («хоча б один»), доступність; спочатку доступні, потім недоступні
  const visibleItems = filterServices(items, { query, selectedTags, availableOnly })

  // Копія параметрів: змінюємо лише власний ключ, інші лишаються.
  // replace: кожна введена літера замінює поточний запис історії,
  // а не створює нову зупинку для кнопки «Назад».
  function setQuery(value) {
    const next = new URLSearchParams(searchParams)
    if (value === '') next.delete('q')
    else next.set('q', value)
    setSearchParams(next, { replace: true })
  }

  // Застосування тегів — окремий запис історії, як і перемикання прапорця.
  // Повторюваний параметр: ?tag=Екрани&tag=Телефони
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

  // Усі три умови скидаються одним викликом setter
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
