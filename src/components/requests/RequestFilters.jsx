import AppButton from '../ui/AppButton.jsx'
import FormField from '../ui/FormField.jsx'

// Керовані поля списку заявок; значення й callbacks надає useRequestFilters.
// items: послуги каталогу для фільтра.
export default function RequestFilters({
  items,
  query,
  service,
  sort,
  review,
  rating,
  technician = 'all',
  technicians = [],
  onTechnicianChange = () => {},
  onQueryChange,
  onServiceChange,
  onSortChange,
  onReviewChange,
  onRatingChange,
  onReset,
}) {
  return (
    <div className="catalog-filters request-filters" role="search" aria-label="Пошук, фільтр і сортування заявок">
      <FormField
        id="requests-query"
        label="Пошук у заявках"
        hint="Номер, будь-яка послуга заявки, пристрій, виробник, модель або опис."
      >
        <input
          id="requests-query"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-describedby="requests-query-hint"
        />
      </FormField>

      <FormField id="requests-service" label="Містить послугу">
        <select
          id="requests-service"
          value={service}
          onChange={(event) => onServiceChange(event.target.value)}
        >
          <option value="all">Усі послуги</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} (від {item.price} грн)
            </option>
          ))}
        </select>
      </FormField>

      {/* Л 10: відповідальний майстер; варіанти з імен — з акаунтів майстрів */}
      <FormField id="requests-technician" label="Майстер">
        <select
          id="requests-technician"
          value={technician}
          onChange={(event) => onTechnicianChange(event.target.value)}
        >
          <option value="all">Усі майстри</option>
          <option value="mine">Мої заявки</option>
          <option value="none">Без майстра</option>
          {technicians.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.name}</option>
          ))}
        </select>
      </FormField>

      <FormField id="requests-review" label="Наявність відгуку">
        <select
          id="requests-review"
          value={review}
          onChange={(event) => onReviewChange(event.target.value)}
        >
          <option value="all">Усі заявки</option>
          <option value="with">З відгуком</option>
          <option value="without">Без відгуку</option>
        </select>
      </FormField>

      <FormField
        id="requests-rating"
        label="Оцінка"
        hint={review === 'without' ? 'Недоступно для заявок без відгуку.' : ''}
      >
        <select
          id="requests-rating"
          value={rating}
          onChange={(event) => onRatingChange(event.target.value)}
          disabled={review === 'without'}
          aria-describedby={review === 'without' ? 'requests-rating-hint' : undefined}
        >
          <option value="all">Усі оцінки</option>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={String(value)}>{value} із 5</option>
          ))}
        </select>
      </FormField>

      <FormField id="requests-sort" label="Упорядкування">
        <select
          id="requests-sort"
          value={sort}
          onChange={(event) => onSortChange(event.target.value)}
        >
          <option value="service">За назвою послуги</option>
          <option value="cost-asc">Вартість: спочатку менша</option>
          <option value="cost-desc">Вартість: спочатку більша</option>
          <option value="rating-desc">Оцінка: спочатку вищі</option>
          <option value="rating-asc">Оцінка: спочатку нижчі</option>
          <option value="unread-first">Спочатку непрочитані</option>
        </select>
      </FormField>

      <AppButton variant="secondary" onClick={onReset}>
        Скинути умови
      </AppButton>
    </div>
  )
}
