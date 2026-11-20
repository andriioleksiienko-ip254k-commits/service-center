import { findStatus } from '../../data/requestStatuses.js'

// Л 5: компактна позначка статусу заявки. Назва завжди текстом, колір — додатково.
export default function StatusBadge({ status }) {
  const { label, tone } = findStatus(status)
  return <span className={`status-badge status-badge-${tone}`}>{label}</span>
}
