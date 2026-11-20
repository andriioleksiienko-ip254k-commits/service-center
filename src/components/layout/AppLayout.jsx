import { Outlet } from 'react-router'
import SiteHeader from './SiteHeader.jsx'
import ScrollToTop from '../navigation/ScrollToTop.jsx'
import ServerStatusBanner from './ServerStatusBanner.jsx'
import AuthProvider from '../../providers/AuthProvider.jsx'
import ServiceSelectionProvider from '../../providers/ServiceSelectionProvider.jsx'

// Маршрут-оболонка: дочірня сторінка з'являється в Outlet.
// Л 4: провайдери охоплюють і шапку, бо вона показує ім'я користувача
// та кількість вибраних послуг. Колекцію заявок завантажує лише розділ
// майстра (RequestsLayout), а не вся оболонка.
export default function AppLayout({ title, links, items }) {
  return (
    <AuthProvider>
      <ServiceSelectionProvider items={items}>
        <ScrollToTop />
        <a className="skip-link" href="#main-content">
          Перейти до вмісту
        </a>
        <SiteHeader title={title} links={links} />
        <ServerStatusBanner />
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer>Навчальний проєкт. Каталог послуг і оформлення заявок на ремонт.</footer>
      </ServiceSelectionProvider>
    </AuthProvider>
  )
}
