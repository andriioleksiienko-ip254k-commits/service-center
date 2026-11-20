// Л 6: оцінка для читання: зірки (декоративні) + текст «4 із 5».
export default function RatingStars({ rating }) {
  return (
    <span className="rating-stars">
      <span className="rating-stars-icons" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((value) => (
          <span key={value} className={value <= rating ? 'star-icon filled' : 'star-icon'}>★</span>
        ))}
      </span>
      <span className="rating-stars-text">{rating} із 5</span>
    </span>
  )
}
