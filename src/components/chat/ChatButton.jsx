import AppButton from '../ui/AppButton.jsx'
import UnreadDot from './UnreadDot.jsx'
import useChat from '../../hooks/useChat.js'

// Л 9: кнопка «Чат» для всіх точок входу; кружечок — з тих самих даних, що й дзвіночок
export default function ChatButton({ requestId, className = '', variant = 'secondary' }) {
  const { enabled, openChat, unreadFor } = useChat()
  if (!enabled) return null

  return (
    <AppButton
      variant={variant}
      className={`chat-button ${className}`}
      onClick={(event) => openChat(requestId, event.currentTarget)}
    >
      Чат{' '}<span className="visually-hidden">за заявкою {requestId}</span>
      <UnreadDot count={unreadFor(requestId)} />
    </AppButton>
  )
}
