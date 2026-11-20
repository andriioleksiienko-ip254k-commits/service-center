const SUMMARY_FIELDS = [
  { field: 'deviceType', label: 'Тип пристрою' },
  { field: 'brand', label: 'Виробник' },
  { field: 'model', label: 'Модель' },
  { field: 'problem', label: 'Опис несправності' },
  { field: 'maxCost', label: 'Максимальна вартість, грн' },
]


export default function RequestSummary({ serviceName, minTotal, draft }) {
  return (
    <aside className="request-summary" aria-labelledby="request-summary-title">
      <h3 id="request-summary-title">Поточна чернетка</h3>
      <dl>
        <dt>Послуги</dt>
        <dd>{serviceName || 'Ще не вибрано'}</dd>
        {minTotal !== undefined && (
          <div>
            <dt>Орієнтовна сума</dt>
            <dd>від {minTotal} грн</dd>
          </div>
        )}
        {SUMMARY_FIELDS.map(({ field, label }) => (
          <div key={field}>
            <dt>{label}</dt>
            <dd>{String(draft[field] ?? '').trim() || 'Ще не вказано'}</dd>
          </div>
        ))}
      </dl>
      <p>Цей підсумок не є поданою заявкою.</p>
    </aside>
  )
}
