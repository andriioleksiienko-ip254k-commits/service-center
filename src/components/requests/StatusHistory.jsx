import { findStatus } from '../../data/requestStatuses.js'
import { formatShortDateTime } from '../../domain/formatDate.js'

export default function StatusHistory({ history, id, headingLevel = 4 }) {
  const Heading = `h${headingLevel}`
  const titleId = `${id}-title`

  return (
    <section className="status-history" aria-labelledby={titleId}>
      <Heading id={titleId} className="status-history-title">Історія статусів</Heading>
      {history.length === 0 ? (
        <p className="status-history-empty">Історія статусів поки порожня</p>
      ) : (
        <ol className="status-history-list">
          {history.map((entry, index) => {
            const { label, tone } = findStatus(entry.status)
            return (
              <li key={`${index}-${entry.status}-${entry.changedAt}`} className={`status-history-item status-history-${tone}`}>
                <span className="status-history-label">{label}</span>
                <time dateTime={entry.changedAt}>{formatShortDateTime(entry.changedAt)}</time>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
