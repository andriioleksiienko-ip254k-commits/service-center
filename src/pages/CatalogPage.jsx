import { Link } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import Section from '../components/ui/Section.jsx'
import AppButton from '../components/ui/AppButton.jsx'
import CatalogSummary from '../components/catalog/CatalogSummary.jsx'
import ServiceFilters from '../components/catalog/ServiceFilters.jsx'
import ServiceList from '../components/catalog/ServiceList.jsx'
import useServiceFilters from '../hooks/useServiceFilters.js'

// Сторінка каталогу: фільтри, список, вибір послуг для заявки.
// items: повний масив послуг; isSelected, selectedItems, onAdd, onRemove:
// спільний список вибраних послуг від контейнера; canSelect: чи показувати вибір.
export default function CatalogPage({
  items,
  isSelected,
  selectedItems,
  canSelect,
  onAdd,
  onRemove,
}) {
  const {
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
  } = useServiceFilters(items)

  return (
    <>
      <PageHeading title="Каталог послуг" />
      <CatalogSummary total={items.length} />
      <Section id="catalog" title="Пошук і вибір">
        <ServiceFilters
          query={query}
          tags={tags}
          selectedTags={selectedTags}
          availableOnly={availableOnly}
          onQueryChange={setQuery}
          onTagsChange={setTags}
          onTagRemove={removeTag}
          onAvailableOnlyChange={setAvailableOnly}
          onReset={resetFilters}
        />
        <p className="results-count" aria-live="polite">Показано послуг: {visibleItems.length}</p>
        <ServiceList
          items={visibleItems}
          isSelected={isSelected}
          canSelect={canSelect}
          onAdd={onAdd}
          onRemove={onRemove}
          emptyTitle={items.length === 0
            ? 'Прайс-лист наразі оновлюється. Завітайте пізніше.'
            : 'За цими фільтрами послуг не знайдено'}
          emptyAction={items.length === 0 ? null : (
            <AppButton variant="secondary" onClick={resetFilters}>
              Скинути фільтри
            </AppButton>
          )}
        />
        {canSelect && (
          <div className="catalog-cta card">
            <p>
              {selectedItems.length > 0
                ? <>У заявці: <strong>{selectedItems.map((item) => item.name).join(', ')}</strong></>
                : 'Додайте одну або кілька послуг для одного пристрою.'}
            </p>
            <Link className="app-button app-button-primary" to="/repair-request">
              Оформити заявку ({selectedItems.length})
            </Link>
          </div>
        )}
      </Section>
    </>
  )
}
