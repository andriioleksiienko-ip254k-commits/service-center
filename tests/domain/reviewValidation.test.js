import { expect, test } from 'vitest'
import { REVIEW_COMMENT_MAX, normalizeReview, validateReview } from '../../src/domain/reviewValidation.js'

test.each([[0, false], [1, true], [5, true], [6, false], [3.5, false], ['4', true], [undefined, false]])(
  'оцінка %s → ok=%s',
  (rating, ok) => {
    expect(validateReview({ rating }).ok).toBe(ok)
  },
)

test('коментар необов’язковий, обрізається, межа довжини', () => {
  expect(validateReview({ rating: 5 }).value).toEqual({ rating: 5, comment: '' })
  expect(validateReview({ rating: 5, comment: '  Дякую  ' }).value.comment).toBe('Дякую')
  expect(validateReview({ rating: 5, comment: 'x'.repeat(REVIEW_COMMENT_MAX) }).ok).toBe(true)
  expect(validateReview({ rating: 5, comment: 'x'.repeat(REVIEW_COMMENT_MAX + 1) }).ok).toBe(false)
})

test('збережений відгук: пошкоджене значення стає null', () => {
  expect(normalizeReview(null)).toBeNull()
  expect(normalizeReview({ rating: 9 })).toBeNull()
  expect(normalizeReview({ rating: 4 })).toEqual({ rating: 4, comment: '', createdAt: '' })
})
