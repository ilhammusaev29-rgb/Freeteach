import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCompleted } from '../lib/storage.js'
import Icon from './Icon.jsx'

/**
 * Закреплённая нижняя панель урока: всегда видна.
 * «Назад», точки-прогресс по всем урокам, «Пройден» и крупная кнопка «Далее».
 * Горячие клавиши: Alt + ← / Alt + →.
 */
export default function LessonNav({ lang, lessons, currentId, done, onMarkDone }) {
  const navigate = useNavigate()
  const idx = lessons.findIndex((l) => l.id === currentId)
  const prev = lessons[idx - 1]
  const next = lessons[idx + 1]
  const completed = getCompleted(lang)

  useEffect(() => {
    function onKey(e) {
      if (!e.altKey) return
      if (e.key === 'ArrowLeft' && prev) {
        e.preventDefault()
        navigate(`/learn/${lang}/${prev.id}`)
      } else if (e.key === 'ArrowRight' && next) {
        e.preventDefault()
        navigate(`/learn/${lang}/${next.id}`)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lang, prev, next, navigate])

  function goNext() {
    if (!done) onMarkDone(true)
    navigate(next ? `/learn/${lang}/${next.id}` : `/learn/${lang}`)
  }

  return (
    <nav
      aria-label="Навигация по урокам"
      className="sticky bottom-0 z-20 -mx-4 mt-auto shrink-0 border-t border-slate-800 bg-slate-950 px-4 py-3"
    >
      <div className="flex items-center gap-3">
        {/* Назад */}
        {prev ? (
          <Link
            to={`/learn/${lang}/${prev.id}`}
            title={`Предыдущий урок: ${prev.title} (Alt + ←)`}
            className="btn-ghost min-w-0 max-w-[30%] shrink px-3 py-2 text-sm"
          >
            <span aria-hidden>←</span>
            <span className="hidden truncate sm:inline">
              <span className="text-slate-500">Назад:</span> {prev.title}
            </span>
            <span className="sm:hidden">Назад</span>
          </Link>
        ) : (
          <Link to={`/learn/${lang}`} className="btn-ghost shrink-0 px-3 py-2 text-sm" title="К списку уроков">
            ← <span className="hidden sm:inline">Все уроки</span>
          </Link>
        )}

        {/* Прогресс: «тропинка» из уроков, соединённая линией */}
        <div className="hidden min-w-0 flex-1 flex-col items-center gap-1 md:flex">
          <div className="relative flex flex-wrap items-center justify-center gap-1">
            <span className="absolute inset-x-2 top-1/2 -z-10 h-px -translate-y-1/2 bg-slate-800" aria-hidden />
            {lessons.map((l) => {
              const isCur = l.id === currentId
              const isDone = completed.has(l.id) || (isCur && done)
              return (
                <Link
                  key={l.id}
                  to={`/learn/${lang}/${l.id}`}
                  title={`Урок ${l.id}. ${l.title}${isDone ? ' ✓' : ''}`}
                  aria-current={isCur ? 'step' : undefined}
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-950"
                >
                  <span
                    className={`rounded-full transition-colors ${
                      isCur
                        ? 'h-3 w-3 bg-accent shadow-[0_0_0_3px_rgb(var(--c-accent)/0.25)]'
                        : isDone
                          ? 'h-2 w-2 bg-success'
                          : 'h-2 w-2 bg-slate-700 hover:bg-slate-500'
                    }`}
                  />
                </Link>
              )
            })}
          </div>
          <span className="text-xs tabular-nums text-slate-500">
            Урок {idx + 1} из {lessons.length}
          </span>
        </div>
        <span className="flex-1 text-center text-xs text-slate-500 md:hidden">
          {idx + 1} / {lessons.length}
        </span>

        {/* Пройден */}
        <button
          type="button"
          onClick={() => onMarkDone(!done)}
          title={done ? 'Снять отметку' : 'Отметить урок как пройденный'}
          className={`btn-ghost shrink-0 px-3 py-2 text-sm ${done ? 'text-success' : ''}`}
        >
          <Icon name="check" className={`h-4 w-4 ${done ? '' : 'text-slate-500'}`} />
          <span className="hidden lg:inline">{done ? 'Пройден' : 'Отметить пройденным'}</span>
        </button>

        {/* Далее */}
        <button
          type="button"
          onClick={goNext}
          title={next ? `Следующий урок: ${next.title} (Alt + →)` : 'Завершить курс'}
          className="btn-inverse min-w-0 max-w-[40%] shrink px-4 py-2 text-sm"
        >
          <span className="hidden truncate sm:inline">{next ? <>Далее: {next.title}</> : 'Завершить курс'}</span>
          <span className="sm:hidden">{next ? 'Далее' : 'Готово'}</span>
          <span aria-hidden>→</span>
        </button>
      </div>
    </nav>
  )
}
