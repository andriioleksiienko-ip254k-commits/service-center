import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import useServiceSelection from '../hooks/useServiceSelection.js'

export default function LegacyNewRequestRedirect() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { addService } = useServiceSelection()
  const serviceId = searchParams.get('serviceId')

  const redirected = useRef(false)

  useEffect(() => {
    if (redirected.current) return
    redirected.current = true
    if (serviceId) addService(serviceId)
    navigate('/repair-request', { replace: true })
  }, [serviceId, addService, navigate])

  return <p role="status">Перехід до оформлення заявки…</p>
}
