// Л 4: застосовані теги біля кнопки фільтра. Кожну плашку можна прибрати
// кнопкою × без повторного відкриття вікна.
export default function ActiveTags({ tags, onRemove }) {
  if (tags.length === 0) return null

  return (
    <ul className="tag-list active-tags" aria-label="Активні теги">
      {tags.map((tag) => (
        <li key={tag} className="tag tag-removable">
          {tag}
          <button
            type="button"
            className="tag-remove"
            onClick={() => onRemove(tag)}
            aria-label={`Прибрати тег «${tag}»`}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  )
}
