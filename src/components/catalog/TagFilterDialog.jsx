import { useRef, useState } from 'react'
import AppButton from '../ui/AppButton.jsx'

// Л 4: кнопка «Обрати теги» + модальне вікно <dialog> «Фільтр за тегами».
// Поки вікно відкрите, вибір — це чернетка (draft). «Застосувати» передає її
// у фільтр, «Скасувати» та Escape закривають вікно без змін, «Очистити»
// прибирає всі теги лише в чернетці.
// tags: усі теги каталогу; selectedTags: застосовані; onApply(масив): новий фільтр.
export default function TagFilterDialog({ tags, selectedTags, onApply }) {
  const dialogRef = useRef(null)
  const [draft, setDraft] = useState(selectedTags)

  function open() {
    setDraft(selectedTags) // чернетка починається з поточного фільтра
    dialogRef.current?.showModal()
  }

  function close() {
    dialogRef.current?.close()
  }

  function toggle(tag) {
    setDraft((previous) => (
      previous.includes(tag)
        ? previous.filter((entry) => entry !== tag)
        : [...previous, tag]
    ))
  }

  function apply() {
    // Порядок як у загальному списку тегів (за абеткою)
    onApply(tags.filter((tag) => draft.includes(tag)))
    close()
  }

  return (
    <>
      <AppButton variant="secondary" onClick={open}>
        Обрати теги{selectedTags.length > 0 ? ` (${selectedTags.length})` : ''}
      </AppButton>

      {/* Escape закриває <dialog> сам; фільтр при цьому не змінюється */}
      <dialog
        ref={dialogRef}
        className="tag-dialog"
        aria-labelledby="tag-dialog-title"
        aria-describedby="tag-dialog-hint"
      >
        <h2 id="tag-dialog-title">Фільтр за тегами</h2>
        <p id="tag-dialog-hint" className="field-hint">
          Можна вибрати кілька тегів: покажемо послуги, що мають хоча б один із них.
        </p>
        <ul className="tag-list tag-options">
          {tags.map((tag) => {
            const checked = draft.includes(tag)
            return (
              <li key={tag}>
                <button
                  type="button"
                  className={checked ? 'tag tag-toggle tag-toggle-on' : 'tag tag-toggle'}
                  aria-pressed={checked}
                  onClick={() => toggle(tag)}
                >
                  {checked && <span aria-hidden="true">✓ </span>}
                  {tag}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="field-hint" aria-live="polite">Вибрано тегів: {draft.length}</p>
        <div className="dialog-actions">
          <AppButton onClick={apply}>Застосувати</AppButton>
          <AppButton variant="secondary" onClick={close}>Скасувати</AppButton>
          <AppButton variant="secondary" className="dialog-clear" onClick={() => setDraft([])} disabled={draft.length === 0}>
            Очистити
          </AppButton>
        </div>
      </dialog>
    </>
  )
}
