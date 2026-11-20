import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import useServiceSelection from '../hooks/useServiceSelection.js'

// Старі посилання /requests/new?serviceId=srv-001 (Л 2–3) тепер ведуть
// до оформлення: послугу з параметра додаємо до вибору й відкриваємо /repair-request.
export default function LegacyNewRequestRedirect() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { addService } = useServiceSelection()
  const serviceId = searchParams.get('serviceId')

  useEffect(() => {
    if (serviceId) addService(serviceId)
    navigate('/repair-request', { replace: true })
    // Перехід виконуємо один раз для адреси, з якою відкрили сторінку
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <p role="status">Перехід до оформлення заявки…</p>
}
