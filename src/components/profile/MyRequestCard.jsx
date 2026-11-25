import { Link } from 'react-router'
import StatusBadge from '../requests/StatusBadge.jsx'
import RepairProgress from './RepairProgress.jsx'
import StatusHistory from '../requests/StatusHistory.jsx'
import ReviewBlock from './ReviewBlock.jsx'
import ChatButton from '../chat/ChatButton.jsx'
import UnreadDot from '../chat/UnreadDot.jsx'
import useChat from '../../hooks/useChat.js'
import { CLARIFICATION_STATUS } from '../../domain/chat.js'
import { servicesOfRequest } from '../../domain/requestServices.js'
import { formatDateTime } from '../../domain/formatDate.js'

// Л 6: одна заявка в «Мої заявки». Заголовок — кнопка з aria-expanded:
// згорнута картка показує номер, дату, послуги й статус; розкрита — прогрес,
// пристрій, опис, послуги, бюджет і блок відгуку.
// Л 9: червоний кружечок біля заголовка — непрочитані повідомлення майстра;
// кнопка «Чат» — коли потрібне уточнення або вже є листування.
export default function MyRequestCard({ request, items, expanded, onToggle, onReviewSaved }) {
  const { unreadFor } = useChat()
  const unread = unreadFor(request.id)
  const showChat = request.status === CLARIFICATION_STATUS || (request.chat?.total ?? 0) > 0 || unread > 0
  const requestServices = servicesOfRequest(request, items)
  const names = requestServices.map((entry) => entry.name).join(', ')
  const date = formatDateTime(request.createdAt)
  const panelId = `my-request-${request.id}`

  return (
    <article className={expanded ? 'my-request expanded' : 'my-request'}>
      <h3 className="my-request-heading">
        <button
          type="button"
          className="my-request-toggle"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => onToggle(request.id)}
        >
          <span className="my-request-chevron" aria-hidden="true">▸</span>
          <span className="my-request-summary">
            <span className="my-request-number">
              Заявка {request.id}
              <UnreadDot count={unread} label="нові повідомлення від майстра" />
            </span>
            {date && <span className="my-request-date">{date}</span>}
            <span className="my-request-services">{names}</span>
          </span>
          <StatusBadge status={request.status} />
        </button>
      </h3>

      <div id={panelId} className="my-request-panel" hidden={!expanded}>
        <RepairProgress
          status={request.status}
          aside={showChat ? <ChatButton requestId={request.id} /> : null}
          history={<StatusHistory history={request.statusHistory ?? []} id={`history-${request.id}`} />}
        />

        <dl className="info-pairs my-request-details">
          {/* Л 10: відповідальний майстер — ім'я з його акаунта */}
          <dt>Майстер</dt>
          <dd>{request.technicianName || 'Майстра ще не призначено'}</dd>
          <dt>Пристрій</dt>
          <dd>{[request.deviceType, request.brand, request.model].filter(Boolean).join(' ')}</dd>
          <dt>Опис проблеми</dt>
          <dd className="long-text">{request.problem}</dd>
          <dt>Послуги</dt>
          <dd>
            <ul className="detail-services">
              {requestServices.map((entry) => (
                <li key={entry.id}>
                  {entry.item ? (
                    <>
                      <Link to={`/services/${encodeURIComponent(entry.id)}`}>{entry.name}</Link>
                      <span className="detail-service-price">від {entry.item.price} грн</span>
                    </>
                  ) : (
                    <span className="missing-service">{entry.name}</span>
                  )}
                </li>
              ))}
            </ul>
          </dd>
          {Number.isInteger(request.maxCost) && (
            <>
              <dt>Бюджет</dt>
              <dd>до {request.maxCost} грн</dd>
            </>
          )}
        </dl>

        <ReviewBlock request={request} onSaved={onReviewSaved} />
      </div>
    </article>
  )
}
