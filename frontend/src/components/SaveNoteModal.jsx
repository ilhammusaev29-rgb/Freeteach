import { useState } from 'react'
import { createPortal } from 'react-dom'
import { createNote } from '../lib/api.js'
import Icon from './Icon.jsx'

/**
 * Модалка «Сохранить в профиль»: сохраняет текущий код урока как заметку.
 * Портал в body — иначе fixed-оверлей уносит анимацией перехода между страницами (.page).
 */
export default function SaveNoteModal({ title, code, language, onClose, onSaved }) {
  const [noteTitle, setNoteTitle] = useState(title)
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await createNote({ title: noteTitle, content, code, language })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <div role="presentation" onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-100">Сохранить в профиль</h2>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-100" aria-label="Закрыть">
            <Icon name="x" />
          </button>
        </div>
        <div className="mt-3 space-y-3">
          <input
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            maxLength={200}
            placeholder="Заголовок"
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Комментарий (необязательно)"
            rows={3}
            maxLength={20000}
            className="w-full resize-y rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
          <p className="text-xs text-slate-500">Код урока ({language}) сохранится вместе с заметкой.</p>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={saving} className="btn-primary btn-sm">
            {saving ? 'Сохраняем…' : 'Сохранить'}
          </button>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm">
            Отмена
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
