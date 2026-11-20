// Теги послуги маленькими плашками; список переноситься на новий рядок
export default function TagList({ tags = [] }) {
  if (tags.length === 0) return null

  return (
    <ul className="tag-list" aria-label="Теги послуги">
      {tags.map((tag) => (
        <li key={tag} className="tag">{tag}</li>
      ))}
    </ul>
  )
}
