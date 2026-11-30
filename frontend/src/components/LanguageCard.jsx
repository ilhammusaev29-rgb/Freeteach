import { Link } from 'react-router-dom'
import { courseDuration } from '../data/languages.js'
import { getCompleted } from '../lib/storage.js'
import LangIcon from './LangIcon.jsx'

/**
 * Карточка курса в каталоге — сплошная заливка, как у курсов в каталогах онлайн-школ.
 * big — широкий горизонтальный вариант для «флагманского» курса (разбивает ряд одинаковых карточек).
 */
export default function LanguageCard({ lang, big = false }) {
  const done = getCompleted(lang.slug).size
  const total = lang.lessons.length
  const blocks = [...new Set(lang.lessons.map((l) => l.block))]
  const { bg, fg, sub, chip } = lang.card

  if (big) {
    return (
      <Link
        to={`/learn/${lang.slug}`}
        className={`group relative flex flex-col gap-6 overflow-hidden rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-1 sm:flex-row sm:items-center sm:p-8 ${bg} ${fg}`}
      >
        <LangIcon slug={lang.slug} className="h-20 w-20 shrink-0 transition-transform duration-300 group-hover:rotate-6 sm:h-28 sm:w-28" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            <span className={`rounded-full border px-3 py-1 text-xs font-medium ${chip}`}>{lang.level}</span>
            {blocks.map((b) => (
              <span key={b} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${chip}`}>
                {b}
              </span>
            ))}
          </div>
          <h3 className="mt-3 text-2xl font-black leading-tight sm:text-3xl">{lang.course}</h3>
          <p className={`mt-1.5 max-w-xl text-sm leading-relaxed ${sub}`}>{lang.tagline}</p>
          <div className={`mt-3 text-sm ${sub}`}>
            {total} уроков · {courseDuration(lang)} видео
            {done > 0 && ` · пройдено ${done}`}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
          <div className="text-2xl font-black">Бесплатно</div>
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-lg transition-transform duration-200 group-hover:translate-x-1 ${chip}`}
            aria-hidden
          >
            →
          </span>
        </div>
      </Link>
    )
  }

  return (
    <Link
      to={`/learn/${lang.slug}`}
      className={`group relative flex min-h-[340px] flex-col overflow-hidden rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-1 ${bg} ${fg}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${chip}`}>{lang.level}</span>
        <LangIcon slug={lang.slug} className="h-14 w-14 transition-transform duration-300 group-hover:rotate-6" />
      </div>

      <h3 className="mt-6 text-2xl font-black leading-tight">{lang.course}</h3>
      <p className={`mt-2 text-sm leading-relaxed ${sub}`}>{lang.tagline}</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {blocks.map((b) => (
          <span key={b} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${chip}`}>
            {b}
          </span>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <div className={`text-sm ${sub}`}>
          {total} уроков · {courseDuration(lang)} видео
          {done > 0 && ` · пройдено ${done}`}
        </div>
        <div className="mt-1 flex items-end justify-between gap-3">
          <div>
            <div className="text-2xl font-black">Бесплатно</div>
            <div className={`text-xs ${sub}`}>без регистрации и рассрочки</div>
          </div>
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-lg transition-transform duration-200 group-hover:translate-x-1 ${chip}`}
            aria-hidden
          >
            →
          </span>
        </div>
      </div>
    </Link>
  )
}
