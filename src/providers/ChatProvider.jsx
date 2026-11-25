import { useCallback, useEffect, useRef, useState } from 'react'
import { ChatContext } from '../context/ChatContext.js'
import useAuth from '../hooks/useAuth.js'
import { chatEnabled, chatService } from '../services/chatService.js'
import RequestChatDialog from '../components/chat/RequestChatDialog.jsx'

// Л 9: одне джерело даних для дзвіночка й червоних кружечків — GET /api/notifications.
// Оновлення раз на POLL_MS, поки користувач у системі; після виходу таймер зупиняється.
// Тут же живе єдиний екземпляр RequestChatDialog: усі точки входу викликають openChat.
// URL під час відкриття й закриття не змінюється.
export const POLL_MS = 10_000
const EMPTY = { items: [], unreadTotal: 0 }

export default function ChatProvider({ children }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState(EMPTY)
  const [openChatState, setOpenChatState] = useState(null) // { requestId, opener }
  const activeUserId = chatEnabled ? user?.id : undefined

  const refreshNotifications = useCallback(async () => {
    if (!chatEnabled) return
    try {
      setNotifications(await chatService.getNotifications())
    } catch {
      // Сповіщення — допоміжні: збій не заважає роботі, спробуємо під час наступного оновлення
    }
  }, [])

  useEffect(() => {
    if (!activeUserId) return undefined
    let active = true
    const load = () => chatService.getNotifications()
      .then((data) => { if (active) setNotifications(data) })
      .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    return () => {
      active = false
      clearInterval(timer) // вихід з акаунта або зміна користувача
      setNotifications(EMPTY)
    }
  }, [activeUserId])

  const unreadFor = useCallback((requestId) => (
    notifications.items.find((item) => item.requestId === requestId)?.unread ?? 0
  ), [notifications])

  const unreadIds = new Set(notifications.items.map((item) => item.requestId))

  // opener — кнопка, яка відкрила панель: після закриття фокус повертається до неї
  function openChat(requestId, opener) {
    setOpenChatState({ requestId, opener: opener ?? null })
  }

  const closingOpener = useRef(null)
  function closeChat() {
    closingOpener.current = openChatState?.opener ?? null
    setOpenChatState(null)
  }

  useEffect(() => {
    if (openChatState || !closingOpener.current) return
    const opener = closingOpener.current
    closingOpener.current = null
    // preventScroll: сторінка під панеллю лишається на тій самій позиції
    if (opener.isConnected) opener.focus({ preventScroll: true })
  }, [openChatState])

  const value = {
    enabled: chatEnabled && Boolean(user),
    notifications,
    unreadFor,
    unreadIds,
    openChat,
    refreshNotifications,
  }

  return (
    <ChatContext.Provider value={value}>
      {children}
      {openChatState && (
        <RequestChatDialog
          key={openChatState.requestId}
          requestId={openChatState.requestId}
          onClose={closeChat}
          onChanged={refreshNotifications}
        />
      )}
    </ChatContext.Provider>
  )
}
