import { Link } from 'react-router'
import StatusBadge from '../requests/StatusBadge.jsx'
import RepairProgress from './RepairProgress.jsx'
import ReviewBlock from './ReviewBlock.jsx'
import { servicesOfRequest } from '../../domain/requestServices.js'
import { formatDateTime } from '../../domain/formatDate.js'

// Л 6: одна заявка в «Мої заявки». Заголовок — кнопка з aria-expanded:
// згорнута картка показує номер, дату, послуги й статус; розкрита — прогрес,
// пристрій, опис, послуги, бюджет і блок відгуку.
export default function MyRequestCard({ request, items, expanded, onToggle, onReviewSaved }) {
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
            <span className="my-request-number">Заявка {request.id}</span>
            {date && <span className="my-request-date">{date}</span>}
            <span className="my-request-services">{names}</span>
          </span>
          <StatusBadge status={request.status} />
        </button>
      </h3>

      <div id={panelId} className="my-request-panel" hidden={!expanded}>
        <RepairProgress status={request.status} />

        <dl className="info-pairs my-request-details">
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
