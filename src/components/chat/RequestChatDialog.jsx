import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import StatusBadge from '../requests/StatusBadge.jsx'
import { chatService } from '../../services/chatService.js'
import { errorMessage } from '../../services/ServiceError.js'
import { CHAT_MESSAGE_MAX, isLaterMessage, validateMessage } from '../../domain/chat.js'
import { formatDateTime } from '../../domain/formatDate.js'

// Л 9: спільна панель чату за заявкою — модальне вікно <dialog> справа, поверх сторінки.
// Відкривається через ChatProvider.openChat(requestId, кнопка); URL не змінюється.
//   requestId — заявка; onClose — закрити (фокус поверне провайдер);
//   onChanged — повідомити, що змінилися непрочитані (оновити дзвіночок і кружечки).
// Повідомлення оновлюються раз на POLL_MS, поки панель відкрита.
// Прочитаним вважається лише те, що користувач справді бачить: панель відкрита,
// вкладка активна, повідомлення не нижче поточної позиції прокрутки.
export const POLL_MS = 10_000
const ROLE_LABEL = { technician: 'майстер', customer: 'клієнт' }
const BOTTOM_GAP = 40 // px: «користувач унизу історії»

export default function RequestChatDialog({ requestId, onClose, onChanged }) {
  const dialogRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const [state, setState] = useState({ status: 'loading', messages: [], requestStatus: '', error: '' })
  const [hasNewBelow, setHasNewBelow] = useState(false)
  const [text, setText] = useState('')
  const [sendError, setSendError] = useState('')
  const [isSending, setIsSending] = useState(false)

  const messagesRef = useRef([]) // актуальні повідомлення для обробників і таймера
  const atBottomRef = useRef(true) // спершу показуємо останні повідомлення
  const lastReadRef = useRef('') // позначка прочитання поточного користувача
  const markingRef = useRef(false)
  const aliveRef = useRef(true)

  // Модальне вікно: showModal дає затемнення, фокус усередині й Escape
  useEffect(() => {
    const dialog = dialogRef.current
    aliveRef.current = true
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '') // середовища без підтримки showModal (тести)
    }
    return () => {
      aliveRef.current = false
      if (dialog?.open && typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  // Позначити прочитаним до останнього повідомлення, яке видно в панелі
  const markSeen = useCallback(() => {
    const list = listRef.current
    if (!list || document.visibilityState !== 'visible' || markingRef.current) return
    const visibleBottom = list.scrollTop + list.clientHeight + 2
    let seenId = ''
    for (const element of list.querySelectorAll('[data-message-id]')) {
      if (element.offsetTop + element.offsetHeight > visibleBottom) break
      seenId = element.dataset.messageId
    }
    if (!seenId || !isLaterMessage(messagesRef.current, seenId, lastReadRef.current)) return

    markingRef.current = true
    chatService.markRead(requestId, seenId)
      .then(() => {
        lastReadRef.current = seenId
        onChanged?.()
      })
      .catch(() => {}) // спробуємо під час наступної прокрутки чи оновлення
      .finally(() => {
        markingRef.current = false
      })
  }, [requestId, onChanged])

  // Завантаження й оновлення повідомлень (стан змінюється лише після відповіді сервера)
  const load = useCallback((signal) => chatService.getMessages(requestId, { signal })
    .then((data) => {
      if (!aliveRef.current) return
      const previousCount = messagesRef.current.length
      messagesRef.current = data.messages
      if (isLaterMessage(data.messages, data.lastReadId, lastReadRef.current)) {
        lastReadRef.current = data.lastReadId
      }
      // Нові повідомлення, а користувач читає історію вище — показуємо кнопку, позицію не чіпаємо
      if (previousCount > 0 && data.messages.length > previousCount && !atBottomRef.current) {
        setHasNewBelow(true)
      }
      setState({ status: 'ready', messages: data.messages, requestStatus: data.status, error: '' })
    })
    .catch((error) => {
      if (error?.name === 'AbortError' || !aliveRef.current) return
      // Якщо історія вже є, лишаємо її й показуємо помилку
      setState((previous) => ({
        ...previous,
        status: previous.messages.length ? 'ready' : 'error',
        error: errorMessage(error),
      }))
    }), [requestId])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    const timer = setInterval(() => load(), POLL_MS)
    return () => {
      controller.abort()
      clearInterval(timer) // таймер чату зупиняється після закриття панелі
    }
  }, [load])

  // Після оновлення списку: якщо користувач унизу — прокрутити до нових; потім позначити видиме
  useLayoutEffect(() => {
    const list = listRef.current
    if (list && atBottomRef.current) list.scrollTop = list.scrollHeight
    markSeen()
  }, [state.messages, markSeen])

  // Повернення на вкладку: те, що тепер видно, стає прочитаним
  useEffect(() => {
    document.addEventListener('visibilitychange', markSeen)
    return () => document.removeEventListener('visibilitychange', markSeen)
  }, [markSeen])

  function handleScroll() {
    const list = listRef.current
    atBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < BOTTOM_GAP
    if (atBottomRef.current) setHasNewBelow(false)
    markSeen()
  }

  function scrollToNew() {
    const list = listRef.current
    atBottomRef.current = true
    list.scrollTop = list.scrollHeight
    setHasNewBelow(false)
    markSeen()
  }

  async function handleSend(event) {
    event.preventDefault()
    if (isSending) return // повторне натискання під час запиту ігнорується
    const checked = validateMessage(text)
    if (!checked.ok) {
      setSendError(checked.error)
      return
    }
    setIsSending(true)
    setSendError('')
    try {
      const { message } = await chatService.sendMessage(requestId, checked.value)
      if (!aliveRef.current) return
      atBottomRef.current = true
      lastReadRef.current = message.id
      messagesRef.current = [...messagesRef.current, message]
      setState((previous) => ({ ...previous, status: 'ready', messages: messagesRef.current }))
      setText('') // поле очищується лише після успішної відповіді сервера
    } catch (error) {
      if (aliveRef.current) setSendError(errorMessage(error)) // текст лишається в полі
    } finally {
      if (aliveRef.current) {
        setIsSending(false)
        // Кнопка на час надсилання заблокована й втрачає фокус — повертаємо його в поле,
        // щоб можна було писати далі (і Escape лишався всередині панелі)
        inputRef.current?.focus()
      }
    }
  }

  // Escape (подія cancel) і клік по затемненню закривають панель через провайдер
  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  // Escape обробляємо й самі: так панель закривається однаково в усіх браузерах
  // (і там, де <dialog> не підтримує cancel); preventDefault прибирає подвійний виклик
  function handleKeyDown(event) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    onClose()
  }

  function handleBackdropClick(event) {
    if (event.target === dialogRef.current) onClose()
  }

  const titleId = `chat-title-${requestId}`

  return (
    <dialog
      ref={dialogRef}
      className="chat-dialog"
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onKeyDown={handleKeyDown}
      onClick={handleBackdropClick}
    >
      <div className="chat-panel">
        <header className="chat-header">
          <div className="chat-heading">
            <h2 id={titleId}>Чат за заявкою №{requestId}</h2>
            {state.requestStatus && <StatusBadge status={state.requestStatus} />}
          </div>
          <button type="button" className="chat-close" onClick={onClose} aria-label="Закрити чат">
            ×
          </button>
        </header>

        <div className="chat-body">
          <div ref={listRef} className="chat-messages" onScroll={handleScroll} role="log" aria-label="Історія повідомлень">
            {state.status === 'loading' && <p className="chat-state" role="status">Завантаження повідомлень…</p>}
            {state.status === 'error' && (
              <div className="chat-state">
                <p role="alert" className="form-alert">{state.error}</p>
                <AppButton variant="secondary" onClick={() => load()}>Спробувати ще раз</AppButton>
              </div>
            )}
            {state.status === 'ready' && state.messages.length === 0 && (
              <p className="chat-state">Повідомлень ще немає. Напишіть перше повідомлення.</p>
            )}
            {state.messages.length > 0 && (
              <ol className="chat-list">
                {state.messages.map((message) => (
                  <li
                    key={message.id}
                    data-message-id={message.id}
                    className={message.own ? 'chat-message own' : 'chat-message'}
                  >
                    <p className="chat-meta">
                      <span className="chat-author">
                        {message.own ? 'Ви' : message.authorName}
                        {!message.own && ROLE_LABEL[message.authorRole] && (
                          <span className="chat-role"> · {ROLE_LABEL[message.authorRole]}</span>
                        )}
                      </span>
                      <time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time>
                    </p>
                    <p className="chat-text">{message.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {state.status === 'ready' && state.error && state.messages.length > 0 && (
            <p className="chat-sync-error" role="status">Не вдалося оновити повідомлення: {state.error}</p>
          )}
          {hasNewBelow && (
            <button type="button" className="chat-new-below" onClick={scrollToNew}>
              ↓ До нових повідомлень
            </button>
          )}
        </div>

        <form className="chat-form" onSubmit={handleSend} noValidate>
          <label htmlFor={`chat-input-${requestId}`} className="visually-hidden">Повідомлення</label>
          <textarea
            ref={inputRef}
            id={`chat-input-${requestId}`}
            value={text}
            rows={3}
            maxLength={CHAT_MESSAGE_MAX}
            placeholder="Напишіть повідомлення…"
            onChange={(event) => {
              setText(event.target.value)
              setSendError('')
            }}
            aria-invalid={Boolean(sendError)}
            aria-describedby={sendError ? `chat-error-${requestId}` : undefined}
          />
          {sendError && (
            <p id={`chat-error-${requestId}`} role="alert" className="field-error">{sendError}</p>
          )}
          <AppButton type="submit" disabled={isSending}>
            {isSending ? 'Надсилання…' : 'Надіслати'}
          </AppButton>
        </form>
      </div>
    </dialog>
  )
}
