import { Outlet } from 'react-router'
import SiteHeader from './SiteHeader.jsx'
import ScrollToTop from '../navigation/ScrollToTop.jsx'
import ServerStatusBanner from './ServerStatusBanner.jsx'
import AuthProvider from '../../providers/AuthProvider.jsx'
import ServiceSelectionProvider from '../../providers/ServiceSelectionProvider.jsx'
import ChatProvider from '../../providers/ChatProvider.jsx'

// Маршрут-оболонка: дочірня сторінка з'являється в Outlet.
// Л 4: провайдери охоплюють і шапку, бо вона показує ім'я користувача
// та кількість вибраних послуг. Колекцію заявок завантажує лише розділ
// майстра (RequestsLayout), а не вся оболонка.
export default function AppLayout({ title, links, items }) {
  return (
    <AuthProvider>
      <ServiceSelectionProvider items={items}>
        {/* Л 9: сповіщення й спільне вікно чату для всіх сторінок */}
        <ChatProvider>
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
        </ChatProvider>
      </ServiceSelectionProvider>
    </AuthProvider>
  )
}
