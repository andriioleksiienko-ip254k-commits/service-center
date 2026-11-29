export default function UnreadDot({ count, label = 'непрочитані повідомлення' }) {
  if (!count) return null
  return (
    <span className="unread-dot">
      <span className="visually-hidden"> ({label}: {count})</span>
    </span>
  )
}
