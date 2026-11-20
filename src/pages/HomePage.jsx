import { Link } from 'react-router'
import PageHeading from '../components/ui/PageHeading.jsx'
import Section from '../components/ui/Section.jsx'
import useAuth from '../hooks/useAuth.js'
import { services } from '../data/services.js'
import { availableFirst } from '../domain/serviceFilters.js'

// Л 5: головна пояснює, що можна відремонтувати, як оформити заявку і що робити далі.
// Увесь зміст береться з каталогу (services.js), тому ціни й описи збігаються з ним.

// Категорії техніки: тег каталогу + підпис картки
const deviceCategories = [
  { tag: 'Ноутбуки', icon: '💻', text: 'Чищення, заміна батареї, клавіатури чи матриці.' },
  { tag: 'Комп’ютери', icon: '🖥️', text: 'Системні блоки: апгрейд, живлення, програми.' },
  { tag: 'Телефони', icon: '📱', text: 'Екран і роз’єм заряджання.' },
]

// Популярні послуги за id; показуються лише доступні (до 4)
const popularIds = ['srv-001', 'srv-009', 'srv-007', 'srv-011']

const steps = [
  {
    title: 'Оберіть одну або кілька послуг',
    text: 'У каталозі натисніть «Додати до заявки» для всіх робіт, потрібних одному пристрою.',
  },
  {
    title: 'Вкажіть дані пристрою й опишіть проблему',
    text: 'Тип, виробник і модель, симптоми несправності та бюджет, на який ви погоджуєтеся.',
  },
  {
    title: 'Надішліть заявку та збережіть її номер',
    text: 'Після надсилання ви побачите номер заявки. Майстер зв’яжеться з вами для погодження.',
  },
]

// Приклади робіт для категорії: спершу доступні послуги з цим тегом, до трьох
function examplesFor(tag) {
  return availableFirst(services.filter((item) => item.tags.includes(tag))).slice(0, 3)
}

function catalogLink(tag) {
  return `/services?${new URLSearchParams({ tag })}`
}

export default function HomePage() {
  const { user } = useAuth()
  const isTechnician = user?.role === 'technician'
  const popular = popularIds
    .map((id) => services.find((item) => item.id === id))
    .filter((item) => item && item.available)
    .slice(0, 4)

  return (
    <>
      {/* 1. Перший екран */}
      <div className="hero">
        <p className="hero-eyebrow">Сервісний центр FixIT Service</p>
        <PageHeading title="Ремонт комп’ютерів, ноутбуків і телефонів" />
        <p className="page-lead">
          Виберіть потрібні роботи в каталозі, перевірте ціну «від» і доступність,
          а потім оформіть одну заявку на свій пристрій. Майстер погодить із вами
          деталі й вартість перед ремонтом.
        </p>
        <div className="hero-actions">
          <Link className="app-button app-button-primary app-button-large" to="/services">
            Переглянути послуги
          </Link>
          <a className="app-button app-button-secondary app-button-large" href="#how-to">
            Як подати заявку
          </a>
          {isTechnician && (
            <Link className="app-button app-button-secondary app-button-large" to="/requests">
              Список заявок
            </Link>
          )}
        </div>
      </div>

      {/* 2. З якою технікою працюємо */}
      <Section id="devices" title="З якою технікою працюємо">
        <ul className="home-grid home-grid-3">
          {deviceCategories.map((category) => (
            <li key={category.tag} className="card device-card">
              <h3>
                <span className="device-icon" aria-hidden="true">{category.icon}</span>
                {category.tag}
              </h3>
              <p className="device-text">{category.text}</p>
              <ul className="device-examples">
                {examplesFor(category.tag).map((item) => (
                  <li key={item.id}>
                    <Link to={`/services/${encodeURIComponent(item.id)}`}>{item.name}</Link>
                  </li>
                ))}
              </ul>
              <Link className="device-link" to={catalogLink(category.tag)}>
                Усі послуги: {category.tag}
                <span aria-hidden="true"> →</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 3. Популярні послуги */}
      <Section id="popular" title="Популярні послуги">
        <ul className="home-grid home-grid-4">
          {popular.map((item) => (
            <li key={item.id} className="card popular-card">
              <h3>{item.name}</h3>
              <p className="popular-description">{item.description}</p>
              <p className="price">Від {item.price} грн</p>
              <Link
                className="app-button app-button-secondary"
                to={`/services/${encodeURIComponent(item.id)}`}
              >
                Детальніше<span className="visually-hidden"> про послугу «{item.name}»</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 4. Як подати заявку (ціль посилання з першого екрана) */}
      <section id="how-to" className="how-to card" aria-labelledby="how-to-title">
        <h2 id="how-to-title">Як подати заявку</h2>
        <ol className="steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number" aria-hidden="true">{index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link className="app-button app-button-primary app-button-large" to="/services">
          Обрати послуги
        </Link>
      </section>
    </>
  )
}
