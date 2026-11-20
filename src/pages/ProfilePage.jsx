import PageHeading from '../components/ui/PageHeading.jsx'
import Section from '../components/ui/Section.jsx'
import ProfileForm from '../components/profile/ProfileForm.jsx'
import MyRequests from '../components/profile/MyRequests.jsx'
import useAuth from '../hooks/useAuth.js'

// Л 6: /profile — профіль клієнта (доступ: App.jsx, RequireRole).
// Два блоки: «Особисті дані» та «Мої заявки».
export default function ProfilePage({ items }) {
  const { user } = useAuth()

  return (
    <>
      <PageHeading title="Мій профіль" />
      <p className="page-lead">Вітаємо, {user.name}! Тут ваші контактні дані та заявки на ремонт.</p>
      <div className="profile-layout">
        <Section id="profile-data" title="Особисті дані">
          <div className="card profile-card">
            {/* key: після зміни акаунта форма заповнюється заново */}
            <ProfileForm key={user.id} />
          </div>
        </Section>
        <Section id="profile-requests" title="Мої заявки">
          <MyRequests items={items} />
        </Section>
      </div>
    </>
  )
}
