import RatingStars from './RatingStars.jsx'
import { formatDateTime } from '../../domain/formatDate.js'

// Л 6: збережений відгук у режимі читання (профіль клієнта й деталі заявки майстра)
export default function ReviewView({ review, title, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`
  const date = formatDateTime(review.createdAt)

  return (
    <div className="review-view">
      {title && <Heading className="review-title">{title}</Heading>}
      <RatingStars rating={review.rating} />
      {review.comment
        ? <p className="review-comment">{review.comment}</p>
        : <p className="review-comment review-comment-empty">Без коментаря.</p>}
      {date && <p className="review-date">Залишено: {date}</p>}
    </div>
  )
}
