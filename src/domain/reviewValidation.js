// Л 6: оцінка й відгук клієнта після оплати ремонту.
// review у заявці: { rating: 1–5, comment: string ('' — без коментаря), createdAt: ISO-рядок }
// Однакові правила для браузера, локального сервісу й сервера.
export const REVIEW_COMMENT_MAX = 1000

export function validateReview(input) {
  const errors = {}
  const rating = Number(input?.rating)
  const comment = typeof input?.comment === 'string' ? input.comment.trim() : ''

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Виберіть оцінку від 1 до 5 зірок.'
  }
  if (comment.length > REVIEW_COMMENT_MAX) {
    errors.comment = `Відгук має містити не більше ${REVIEW_COMMENT_MAX} символів.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, errors: {}, value: { rating, comment } }
}

// Збережений відгук або null, якщо поле відсутнє чи пошкоджене
export function normalizeReview(value) {
  if (!value || typeof value !== 'object') return null
  const rating = value.rating
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null
  return {
    rating,
    comment: typeof value.comment === 'string' ? value.comment : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
  }
}
