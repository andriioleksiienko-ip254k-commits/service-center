import { useEffect, useRef, useState } from 'react'
import useChat from '../../hooks/useChat.js'
import { formatDateTime } from '../../domain/formatDate.js'

// Л 9: дзвіночок у шапці (клієнт і майстер). Лічильник і список — ті самі дані,
// що й червоні кружечки на кнопках «Чат». Пункт списку відкриває чат заявки
// поверх поточної сторінки; після закриття фокус повертається на дзвіночок.
export default function NotificationBell() {
  const { enabled, notifications, openChat } = useChat()
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)

  // Клік поза списком або Escape закриває його
  useEffect(() => {
    if (!open) return undefined
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!enabled) return null
  const total = notifications.unreadTotal

  return (
    <div className="bell" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="bell-button"
        aria-expanded={open}
        aria-controls="bell-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">🔔</span>
        <span className="visually-hidden">
          Сповіщення{total ? `: непрочитаних повідомлень ${total}` : ''}
        </span>
        {total > 0 && <span className="bell-count" aria-hidden="true">{total > 99 ? '99+' : total}</span>}
      </button>

      {open && (
        <div id="bell-panel" className="bell-panel">
          <p className="bell-title">Нові повідомлення</p>
          {notifications.items.length === 0 ? (
            <p className="bell-empty">Нових повідомлень немає.</p>
          ) : (
            <ul className="bell-list">
              {notifications.items.map((item) => (
                <li key={item.requestId}>
                  <button
                    type="button"
                    className="bell-item"
                    onClick={() => {
                      setOpen(false)
                      openChat(item.requestId, buttonRef.current)
                    }}
                  >
                    <span className="bell-item-head">
                      <strong>Заявка {item.requestId}</strong>
                      <time dateTime={item.lastUnreadAt}>{formatDateTime(item.lastUnreadAt)}</time>
                    </span>
                    <span className="bell-item-text">{item.excerpt}</span>
                    {item.unread > 1 && <span className="bell-item-count">+{item.unread - 1} ще</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
