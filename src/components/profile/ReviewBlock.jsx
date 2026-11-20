import { useState } from 'react'
import AppButton from '../ui/AppButton.jsx'
import ReviewView from '../reviews/ReviewView.jsx'
import { requestService } from '../../services/requestService.js'
import { REVIEW_COMMENT_MAX, validateReview } from '../../domain/reviewValidation.js'
import { errorMessage } from '../../services/ServiceError.js'

// «1 зірка», «2 зірки», «5 зірок»
function starsText(value) {
  if (value === 1) return '1 зірка'
  if (value >= 2 && value <= 4) return `${value} зірки`
  return `${value} зірок`
}

// Л 6: «Оцініть ремонт» у розкритій заявці зі статусом «Оплачена».
// Оцінка — група радіокнопок (стрілки на клавіатурі змінюють вибір),
// коментар необов'язковий. Один відгук на заявку: після збереження —
// «Дякуємо за відгук» і відгук у режимі читання.
// onSaved(record) — оновлена заявка з полем review.
export default function ReviewBlock({ request, onSaved }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  if (request.review) {
    return (
      <section className="review-block review-done" aria-label="Ваш відгук">
        <p className="review-thanks">Дякуємо за відгук</p>
        <ReviewView review={request.review} />
      </section>
    )
  }

  if (request.status !== 'paid') return null

  const groupName = `rating-${request.id}`
  const commentId = `review-comment-${request.id}`

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return
    const result = validateReview({ rating, comment })
    if (!result.ok) {
      setError(Object.values(result.errors).join(' '))
      return
    }
    setError('')
    setIsSaving(true)
    try {
      const record = await requestService.addReview(request.id, result.value)
      onSaved(record)
    } catch (cause) {
      setError(errorMessage(cause))
      setIsSaving(false)
    }
  }

  return (
    <section className="review-block" aria-labelledby={`${groupName}-title`}>
      <h4 id={`${groupName}-title`} className="review-title">Оцініть ремонт</h4>
      <form noValidate onSubmit={handleSubmit} aria-busy={isSaving}>
        <fieldset className="star-rating" disabled={isSaving}>
          <legend>Оцінка (обов’язково)</legend>
          <div className="star-options">
            {[1, 2, 3, 4, 5].map((value) => {
              const id = `${groupName}-${value}`
              return (
                <span key={value} className="star-option">
                  <input
                    id={id}
                    className="star-input"
                    type="radio"
                    name={groupName}
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                  />
                  <label htmlFor={id} className={value <= rating ? 'star filled' : 'star'}>
                    <span aria-hidden="true">★</span>
                    <span className="visually-hidden">{starsText(value)}</span>
                  </label>
                </span>
              )
            })}
          </div>
          <p className="field-hint" aria-live="polite">
            {rating > 0 ? `Вибрано: ${rating} із 5` : 'Виберіть від 1 до 5 зірок.'}
          </p>
        </fieldset>

        <div className="form-field">
          <label htmlFor={commentId}>Відгук (необов’язково)</label>
          <textarea
            id={commentId}
            value={comment}
            maxLength={REVIEW_COMMENT_MAX}
            rows={3}
            onChange={(event) => setComment(event.target.value)}
            disabled={isSaving}
            aria-describedby={`${commentId}-hint`}
          />
          <p id={`${commentId}-hint`} className="field-hint">
            Що сподобалося або що варто покращити. До {REVIEW_COMMENT_MAX} символів.
          </p>
        </div>

        {error && <p role="alert" className="form-alert">{error}</p>}
        <AppButton type="submit" disabled={rating === 0 || isSaving}>
          {isSaving ? 'Надсилання…' : 'Надіслати відгук'}
        </AppButton>
      </form>
    </section>
  )
}
