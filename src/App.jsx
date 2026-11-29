import { Route, Routes } from 'react-router'
import AppLayout from './components/layout/AppLayout.jsx'
import RequestsLayout from './components/layout/RequestsLayout.jsx'
import RequireRole from './components/navigation/RequireRole.jsx'
import HomePage from './pages/HomePage.jsx'
import CatalogContainer from './pages/CatalogContainer.jsx'
import ServiceDetailsPage from './pages/ServiceDetailsPage.jsx'
import RequestsPage from './pages/RequestsPage.jsx'
import RequestDetailsPage from './pages/RequestDetailsPage.jsx'
import RequestEditPage from './pages/RequestEditPage.jsx'
import RepairRequestPage from './pages/RepairRequestPage.jsx'
import LegacyNewRequestRedirect from './pages/LegacyNewRequestRedirect.jsx'
import LoginPage from './pages/LoginPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import { services } from './data/services.js'

const navigationLinks = [
  { to: '/', label: 'Головна', end: true },
  { to: '/services', label: 'Каталог послуг' },
  { to: '/requests', label: 'Заявки', roles: ['technician'] },
  { to: '/profile', label: 'Мій профіль', roles: ['customer'] },
]

export default function App() {
  return (
    <Routes>
      <Route
        element={(
          <AppLayout title="FixIT Service" links={navigationLinks} items={services} />
        )}
      >
        <Route index element={<HomePage />} />

        <Route path="services">
          <Route index element={<CatalogContainer items={services} />} />
          <Route path=":serviceId" element={<ServiceDetailsPage items={services} />} />
        </Route>

        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        <Route
          path="repair-request"
          element={(
            <RequireRole roles={['customer']}>
              <RepairRequestPage />
            </RequireRole>
          )}
        />

        <Route
          path="profile"
          element={(
            <RequireRole roles={['customer']} redirects={{ technician: '/requests' }}>
              <ProfilePage items={services} />
            </RequireRole>
          )}
        />

        <Route path="requests/new" element={<LegacyNewRequestRedirect />} />

        <Route
          path="requests"
          element={(
            <RequireRole roles={['technician']}>
              <RequestsLayout />
            </RequireRole>
          )}
        >
          <Route index element={<RequestsPage items={services} />} />
          <Route path=":requestId" element={<RequestDetailsPage items={services} />} />
          <Route path=":requestId/edit" element={<RequestEditPage items={services} />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
