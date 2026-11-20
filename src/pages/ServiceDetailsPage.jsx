import { Link, useParams } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import Section from '../components/ui/Section.jsx'
import AvailabilityBadge from '../components/catalog/AvailabilityBadge.jsx'
import TagList from '../components/catalog/TagList.jsx'
import SelectionToggle from '../components/catalog/SelectionToggle.jsx'
import useServiceSelection from '../hooks/useServiceSelection.js'
import useAuth from '../hooks/useAuth.js'
import NotFoundPage from './NotFoundPage.jsx'

// Одна розмітка для всіх послуг: дані підставляються за :serviceId з адреси.
// Запис визначає URL, а не останній вибір у контексті, тому пряме відкриття
// адреси не залежить від того, що користувач натискав раніше.
export default function ServiceDetailsPage({ items }) {
  const { serviceId } = useParams()
  const { isSelected, addService, removeService, selectedCount } = useServiceSelection()
  const { user } = useAuth()
  const canSelect = user?.role !== 'technician'

  // Ідентифікатор лишається рядком ('srv-001'), у число його не перетворюємо
  const item = items.find((entry) => entry.id === serviceId)

  // Усі хуки викликано вище умовного повернення
  if (!item) {
    return (
      <NotFoundPage
        title="Послугу не знайдено"
        message="У каталозі немає послуги з таким ідентифікатором."
      />
    )
  }

  const selected = isSelected(item.id)

  return (
    <>
      <p><Link className="back-link" to="/services">← До каталогу</Link></p>

      {/* Верхній блок: коротка інформація й фото (якщо є) */}
      <article className={item.image ? 'service-hero has-image' : 'service-hero'}>
        <div className="service-hero-info">
          <PageHeading title={item.name} />
          <TagList tags={item.tags} />
          <p className="service-intro">{item.description}</p>
          <div className="details-meta">
            <p className="price">Від {item.price} грн</p>
            <AvailabilityBadge available={item.available} />
          </div>
          {canSelect && (
            <div className="details-actions">
              <SelectionToggle
                item={item}
                selected={selected}
                onAdd={addService}
                onRemove={removeService}
                className="app-button-large"
              />
              <Link className="app-button app-button-secondary app-button-large" to="/repair-request">
                Оформити заявку ({selectedCount})
              </Link>
            </div>
          )}
          {selected && <p className="selected-label">✓ Послугу додано до заявки</p>}
        </div>
        {item.image && (
          <img
            className="service-image"
            src={item.image}
            alt={item.imageAlt}
            width="640"
            height="440"
          />
        )}
      </article>

      {/* Повний опис: чотири однакові блоки */}
      <div className="service-info">
        <Section id="service-when" title="Коли потрібна ця послуга">
          <p>{item.whenNeeded}</p>
        </Section>

        <Section id="service-included" title="Що входить у роботу">
          <ul className="check-list">
            {item.included.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </Section>

        <Section id="service-price" title="Термін і вартість">
          <dl className="info-pairs">
            <dt>Орієнтовний термін</dt>
            <dd>{item.duration}</dd>
            <dt>Стартова вартість</dt>
            <dd>від {item.price} грн</dd>
          </dl>
          <p>{item.priceNote}</p>
        </Section>

        <Section id="service-preparation" title="Що підготувати">
          <p>{item.preparation}</p>
        </Section>
      </div>

      <p className="service-code">Код послуги: <code>{item.id}</code></p>
    </>
  )
}
