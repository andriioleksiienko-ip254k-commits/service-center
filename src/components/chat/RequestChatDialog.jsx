import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import StatusBadge from '../requests/StatusBadge.jsx'
import { chatService } from '../../services/chatService.js'
import { errorMessage } from '../../services/ServiceError.js'
import { CHAT_MESSAGE_MAX, isLaterMessage, validateMessage } from '../../domain/chat.js'
import { formatDateTime } from '../../domain/formatDate.js'

export const POLL_MS = 10_000
const ROLE_LABEL = { technician: 'майстер', customer: 'клієнт' }
const BOTTOM_GAP = 40

export default function RequestChatDialog({ requestId, onClose, onChanged }) {
  const dialogRef = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const [state, setState] = useState({ status: 'loading', messages: [], requestStatus: '', error: '' })
  const [hasNewBelow, setHasNewBelow] = useState(false)
  const [text, setText] = useState('')
  const [sendError, setSendError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState(null)

  const messagesRef = useRef([])
  const atBottomRef = useRef(true)
  const lastReadRef = useRef('')
  const markingRef = useRef(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    const dialog = dialogRef.current
    aliveRef.current = true
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    return () => {
      aliveRef.current = false
      if (dialog?.open && typeof dialog.close === 'function') dialog.close()
    }
  }, [])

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
      .catch(() => {})
      .finally(() => {
        markingRef.current = false
      })
  }, [requestId, onChanged])

  const load = useCallback((signal) => chatService.getMessages(requestId, { signal })
    .then((data) => {
      if (!aliveRef.current) return
      const previousCount = messagesRef.current.length
      messagesRef.current = data.messages
      if (isLaterMessage(data.messages, data.lastReadId, lastReadRef.current)) {
        lastReadRef.current = data.lastReadId
      }
      if (previousCount > 0 && data.messages.length > previousCount && !atBottomRef.current) {
        setHasNewBelow(true)
      }
      setState({ status: 'ready', messages: data.messages, requestStatus: data.status, error: '' })
      setUpdatedAt(new Date())
    })
    .catch((error) => {
      if (error?.name === 'AbortError' || !aliveRef.current) return
      setState((previous) => ({
        ...previous,
        status: previous.messages.length ? 'ready' : 'error',
        error: errorMessage(error),
      }))
    }), [requestId])

  const timerRef = useRef(null)

  const restartTimer = useCallback(() => {
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => load(), POLL_MS)
  }, [load])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    restartTimer()
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') {
        load()
        restartTimer()
      }
    }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('focus', refreshWhenVisible)
    return () => {
      controller.abort()
      clearInterval(timerRef.current)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('focus', refreshWhenVisible)
    }
  }, [load, restartTimer])

  function handleRefresh() {
    if (isRefreshing) return
    setIsRefreshing(true)
    restartTimer()
    load().finally(() => {
      if (aliveRef.current) setIsRefreshing(false)
      onChanged?.()
    })
  }

  useLayoutEffect(() => {
    const list = listRef.current
    if (list && atBottomRef.current) list.scrollTop = list.scrollHeight
    markSeen()
  }, [state.messages, markSeen])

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
    if (isSending) return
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
      setText('')
    } catch (error) {
      if (aliveRef.current) setSendError(errorMessage(error))
    } finally {
      if (aliveRef.current) {
        setIsSending(false)
        inputRef.current?.focus()
      }
    }
  }

  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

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
          <div className="chat-tools">
            <button
              type="button"
              className="chat-refresh"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              {isRefreshing ? 'Оновлення…' : '⟳ Оновити'}
            </button>
            <button type="button" className="chat-close" onClick={onClose} aria-label="Закрити чат">
              ×
            </button>
          </div>
        </header>
        <p className="chat-updated" aria-live="polite">
          {updatedAt
            ? `Оновлюється автоматично кожні 10 с · оновлено о ${updatedAt.toLocaleTimeString('uk-UA')}`
            : 'Оновлюється автоматично кожні 10 с'}
        </p>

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
