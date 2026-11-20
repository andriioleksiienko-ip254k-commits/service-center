import AppButton from '../ui/AppButton.jsx'
import FormField from '../ui/FormField.jsx'
import TagFilterDialog from './TagFilterDialog.jsx'
import ActiveTags from './ActiveTags.jsx'

// Керовані поля каталогу; значення й callbacks надає useServiceFilters.
// Л 4: теги вибираються в модальному вікні, застосовані показуються плашками.
export default function ServiceFilters({
  query,
  tags,
  selectedTags,
  availableOnly,
  onQueryChange,
  onTagsChange,
  onTagRemove,
  onAvailableOnlyChange,
  onReset,
}) {
  return (
    <div className="catalog-filters" role="search" aria-label="Пошук і фільтри послуг">
      <FormField id="catalog-query" label="Пошук за назвою">
        <input
          id="catalog-query"
          type="search"
          name="query"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </FormField>

      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={availableOnly}
          onChange={(event) => onAvailableOnlyChange(event.target.checked)}
        />
        Лише доступні
      </label>

      <AppButton variant="secondary" onClick={onReset}>
        Скинути фільтри
      </AppButton>

      <div className="tag-filter-row">
        <TagFilterDialog tags={tags} selectedTags={selectedTags} onApply={onTagsChange} />
        <ActiveTags tags={selectedTags} onRemove={onTagRemove} />
      </div>
    </div>
  )
}
