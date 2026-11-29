import { findStatus } from '../../data/requestStatuses.js'

export default function StatusBadge({ status }) {
  const { label, tone } = findStatus(status)
  return <span className={`status-badge status-badge-${tone}`}>{label}</span>
}
