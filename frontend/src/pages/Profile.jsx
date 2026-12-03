import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { createNote, deleteNote, listNotes, resendVerification, updateNote } from '../lib/api.js'
import { LANGUAGE_LIST } from '../data/languages.js'
import { getCompleted, getDuelBest, getStreak } from '../lib/storage.js'
import LangIcon from '../components/LangIcon.jsx'
import Icon from '../components/Icon.jsx'

const inputCls =
  'w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm transition focus:border-accent focus:outline-none'

const EMPTY = { title: '', content: '', code: '', language: '' }

const formatDate = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

/** Форма создания/редактирования заметки — без отдельной рамки, просто поля. */
function NoteForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState(initial)
  const [showCode, setShowCode] = useState(Boolean(initial.code))

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function submit(e) {
    e.preventDefault()
    onSave({ ...form, code: showCode ? form.code : null, language: showCode ? form.language || null : null })
  }

  return (
    <form onSubmit={submit} className="space-y-3 py-5">
      <input
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        placeholder="Заголовок"
        maxLength={200}
        className={inputCls}
      />
      <textarea
        value={form.content}
        onChange={(e) => set('content', e.target.value)}
        placeholder="Текст заметки"
        rows={4}
        maxLength={20000}
        className={`${inputCls} resize-y`}
      />
      <label className="flex items-center gap-2 text-sm text-slate-400">
        <input type="checkbox" checked={showCode} onChange={(e) => setShowCode(e.target.checked)} />
        Прикрепить код
      </label>
      {showCode && (
        <div className="space-y-2">
          <select value={form.language || ''} onChange={(e) => set('language', e.target.value)} className={inputCls}>
            <option value="">Язык кода</option>
            {LANGUAGE_LIST.map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.name}
              </option>
            ))}
          </select>
          <textarea
            value={form.code || ''}
            onChange={(e) => set('code', e.target.value)}
            placeholder="Код"
            rows={8}
            maxLength={20000}
            className={`${inputCls} resize-y font-mono`}
          />
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary btn-sm">
          {saving ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm">
          Отмена
        </button>
      </div>
    </form>
  )
}

/** Подтверждение почты — одной строкой под адресом, без плашки. */
// Подтверждение почты временно скрыто: бесплатный Render блокирует SMTP, а Brevo ещё не подключён
// (нужен BREVO_API_KEY в Render, см. README). Бэкенд готов — чтобы включить, поставьте true.
const EMAIL_VERIFICATION = false

function VerifyLine() {
  const { user, setUser } = useAuth()
  const [state, setState] = useState('idle') // idle · sending · sent · error
  const [error, setError] = useState('')

  if (user.email_verified) return null

  async function resend() {
    setState('sending')
    try {
      setUser(await resendVerification())
      setState('sent')
    } catch (e) {
      setError(e.message)
      setState('error')
    }
  }

  return (
    <p className="mt-1 text-sm text-[#f5a524]">
      {state === 'sent' ? (
        'Письмо отправлено — проверьте почту'
      ) : (
        <>
          Почта не подтверждена ·{' '}
          <button type="button" onClick={resend} disabled={state === 'sending'} className="underline underline-offset-4 hover:text-slate-100">
            {state === 'sending' ? 'отправляем…' : state === 'error' ? 'попробовать ещё раз' : 'отправить письмо'}
          </button>
          {state === 'error' && error && <span className="block text-xs text-slate-400">{error}</span>}
        </>
      )}
    </p>
  )
}

/** Сводка — строка крупных цифр с тонкими разделителями. */
function Stats({ notesCount }) {
  const done = LANGUAGE_LIST.reduce((s, l) => s + getCompleted(l.slug).size, 0)
  const total = LANGUAGE_LIST.reduce((s, l) => s + l.lessons.length, 0)
  const { streak } = getStreak()
  const duel = Math.max(...LANGUAGE_LIST.map((l) => getDuelBest(l.slug)))

  const items = [
    [`${done}/${total}`, 'уроков пройдено'],
    [streak, 'дней подряд'],
    [duel, 'рекорд дуэли'],
    [notesCount, 'заметок'],
  ]

  return (
    <dl className="mt-10 grid grid-cols-2 gap-y-6 border-y border-slate-800 py-6 sm:grid-cols-4">
      {items.map(([value, label], i) => (
        <div key={label} className={i > 0 ? 'sm:border-l sm:border-slate-800 sm:pl-6' : ''}>
          <dt className="text-3xl font-semibold tracking-[-0.02em] tabular-nums text-slate-100">{value}</dt>
          <dd className="mt-1 text-sm text-slate-500">{label}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Строка курса: иконка, полоса прогресса, следующий урок. */
function CourseRow({ lang }) {
  const [open, setOpen] = useState(false)
  const completed = getCompleted(lang.slug)
  const total = lang.lessons.length
  const pct = Math.round((completed.size / total) * 100)
  const remaining = lang.lessons.filter((l) => !completed.has(l.id))
  const next = remaining[0]

  return (
    <li className="py-6">
      <div className="flex items-center gap-4">
        <LangIcon slug={lang.slug} className="h-9 w-9 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <Link to={`/learn/${lang.slug}`} className="text-lg font-medium text-slate-100 hover:underline">
              {lang.name}
            </Link>
            <span className="text-sm text-slate-400">
              <span className="font-semibold text-slate-100">{pct}%</span> · {completed.size} из {total}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div className={`h-full rounded-full transition-[width] duration-700 bg-slate-100`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 pl-[3.25rem] text-sm">
        {next ? (
          <Link to={`/learn/${lang.slug}/${next.id}`} className="font-medium text-brand-400 hover:underline">
            {completed.size === 0 ? 'Начать' : 'Дальше'}: {next.id}. {next.title} →
          </Link>
        ) : (
          <span className="font-medium text-success">Курс пройден полностью</span>
        )}
        {remaining.length > 1 && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="text-slate-500 hover:text-slate-300">
            {open ? 'скрыть' : `ещё ${remaining.length - 1} непройденных`}
          </button>
        )}
      </div>

      {open && (
        <ol className="mt-2 space-y-1 pl-[3.25rem] text-sm">
          {remaining.slice(1).map((l) => (
            <li key={l.id}>
              <Link to={`/learn/${lang.slug}/${l.id}`} className="text-slate-400 hover:text-slate-100">
                {l.id}. {l.title}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </li>
  )
}

/** Заметка в ленте — действия появляются при наведении. */
function NoteItem({ note, onEdit, onDelete }) {
  const lang = LANGUAGE_LIST.find((l) => l.slug === note.language)
  return (
    <li className="group py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-100">{note.title || 'Без названия'}</h3>
          <p className="text-xs text-slate-600">
            {formatDate(note.updated_at)}
            {lang && ` · ${lang.name}`}
          </p>
        </div>
        <span className="flex shrink-0 gap-3 text-sm opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <button type="button" onClick={onEdit} className="text-slate-500 hover:text-slate-100">
            изменить
          </button>
          <button type="button" onClick={onDelete} className="text-slate-500 hover:text-danger">
            удалить
          </button>
        </span>
      </div>
      {note.content && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-400">{note.content}</p>}
      {note.code && (
        <pre className="scrollbar-thin mt-3 max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-300">
          {note.code}
        </pre>
      )}
    </li>
  )
}

export default function Profile() {
  const { user, logout } = useAuth()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listNotes()
      .then(setNotes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function handleCreate(data) {
    setSaving(true)
    try {
      const note = await createNote(data)
      setNotes((n) => [note, ...n])
      setCreating(false)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(id, data) {
    setSaving(true)
    try {
      const note = await updateNote(id, data)
      setNotes((n) => n.map((x) => (x.id === id ? note : x)))
      setEditingId(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Удалить заметку без возможности восстановления?')) return
    try {
      await deleteNote(id)
      setNotes((n) => n.filter((x) => x.id !== id))
    } catch (e) {
      setError(e.message)
    }
  }

  const name = user.display_name || user.email

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-8 pt-16">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-2xl font-medium text-slate-100">
            {name.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="t-h2 truncate">{name}</h1>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              {user.email}
              {EMAIL_VERIFICATION && user.email_verified && (
                <Icon name="check" className="h-3.5 w-3.5 text-success" strokeWidth={3} />
              )}
            </p>
            {EMAIL_VERIFICATION && <VerifyLine />}
          </div>
        </div>
        <button type="button" onClick={logout} className="shrink-0 text-sm text-slate-500 hover:text-slate-100">
          Выйти
        </button>
      </header>

      <Stats notesCount={notes.length} />

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-slate-100">Курсы</h2>
        <p className="mt-1 text-sm text-slate-500">Прогресс сохраняется в этом браузере.</p>
        <ul className="mt-2 divide-y divide-slate-800">
          {LANGUAGE_LIST.map((lang) => (
            <CourseRow key={lang.slug} lang={lang} />
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-slate-100">Заметки</h2>
          {!creating && (
            <button type="button" onClick={() => setCreating(true)} className="flex items-center gap-1 text-sm font-medium text-brand-400 hover:underline">
              <Icon name="plus" className="h-4 w-4" /> Новая заметка
            </button>
          )}
        </div>

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        {creating && <NoteForm initial={EMPTY} onSave={handleCreate} onCancel={() => setCreating(false)} saving={saving} />}

        {loading && <p className="mt-4 text-sm text-slate-500">Загружаем…</p>}
        {!loading && notes.length === 0 && !creating && (
          <p className="mt-4 text-sm text-slate-500">
            Пока пусто. Сохраняйте сюда мысли по урокам или код — кнопка «В профиль» есть прямо в редакторе урока.
          </p>
        )}

        <ul className="mt-2 divide-y divide-slate-800">
          {notes.map((note) =>
            editingId === note.id ? (
              <li key={note.id}>
                <NoteForm
                  initial={{ title: note.title, content: note.content, code: note.code || '', language: note.language || '' }}
                  onSave={(data) => handleUpdate(note.id, data)}
                  onCancel={() => setEditingId(null)}
                  saving={saving}
                />
              </li>
            ) : (
              <NoteItem key={note.id} note={note} onEdit={() => setEditingId(note.id)} onDelete={() => handleDelete(note.id)} />
            ),
          )}
        </ul>
      </section>
    </div>
  )
}
