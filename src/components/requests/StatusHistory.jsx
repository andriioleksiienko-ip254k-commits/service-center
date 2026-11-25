import { findStatus } from '../../data/requestStatuses.js'
import { formatShortDateTime } from '../../domain/formatDate.js'

// Л 10: історія статусів заявки — компактний вертикальний список від найдавнішого
// до найновішого. Назви — з чинного списку статусів (requestStatuses.js).
// Спільний для розкритої картки в профілі клієнта й деталей заявки в майстра.
//   history: [{ status, changedAt }]; headingLevel — рівень заголовка блоку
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
              // Той самий статус може повторюватися, тому ключ — разом із позицією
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
