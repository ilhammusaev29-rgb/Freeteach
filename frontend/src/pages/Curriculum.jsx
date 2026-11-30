import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { LANGUAGE_LIST, courseDuration, getLanguage, groupByBlock, plural } from '../data/languages.js'
import { getCompleted, getSavedCode } from '../lib/storage.js'
import LangIcon from '../components/LangIcon.jsx'
import Icon from '../components/Icon.jsx'
import ShareCard from '../components/ShareCard.jsx'

const FILTERS = [
  ['all', 'Все уроки'],
  ['todo', 'Не пройдены'],
  ['done', 'Пройдены'],
]

/** Статус урока: пройден / начат (есть черновик) / не начат */
function lessonStatus(slug, lesson, completed) {
  if (completed.has(lesson.id)) return 'done'
  const draft = getSavedCode(slug, lesson.id, lesson.starterCode)
  return draft != null && draft !== lesson.starterCode ? 'started' : 'new'
}

/** Кольцо прогресса */
function ProgressRing({ pct, size = 88 }) {
  const r = (size - 10) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="6" className="stroke-slate-800" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        className="stroke-success transition-[stroke-dashoffset] duration-700 ease-out-soft"
      />
    </svg>
  )
}

export default function Curriculum() {
  const { lang: slug } = useParams()
  const lang = getLanguage(slug)
  const [filter, setFilter] = useState('all')
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    if (lang) document.title = `${lang.course} · FreeTeach`
  }, [lang])

  const data = useMemo(() => {
    if (!lang) return null
    const completed = getCompleted(slug)
    const status = Object.fromEntries(lang.lessons.map((l) => [l.id, lessonStatus(slug, l, completed)]))
    const channels = {}
    for (const l of lang.lessons) if (l.videoChannel) channels[l.videoChannel] = (channels[l.videoChannel] || 0) + 1
    return {
      completed,
      status,
      blocks: groupByBlock(lang.lessons),
      next: lang.lessons.find((l) => !completed.has(l.id)) ?? null,
      channels: Object.entries(channels).sort((a, b) => b[1] - a[1]),
    }
  }, [lang, slug])

  if (!lang) return <Navigate to="/" replace />

  const { completed, status, blocks, next, channels } = data
  const total = lang.lessons.length
  const doneCount = completed.size
  const pct = Math.round((doneCount / total) * 100)
  const startLesson = next ?? lang.lessons[0]
  const ctaLabel = doneCount === 0 ? 'Начать обучение' : doneCount === total ? 'Пройти заново' : 'Продолжить'
  const { bg, fg, sub, chip } = lang.card

  const visible = (l) => filter === 'all' || (filter === 'done' ? status[l.id] === 'done' : status[l.id] !== 'done')

  return (
    <div className="container-page pb-24 pt-8">
      {/* хлебные крошки */}
      <nav className="text-sm text-slate-500" aria-label="Хлебные крошки">
        <Link to="/" className="hover:text-slate-100">
          Курсы
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-300">{lang.name}</span>
      </nav>

      {/* ШАПКА КУРСА */}
      <header className={`mt-4 overflow-hidden rounded-2xl p-6 sm:p-10 ${bg} ${fg}`}>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className={`text-sm ${sub}`}>{lang.level} · бесплатно</div>
            <h1 className="t-h1 mt-3">{lang.course}</h1>
            <p className={`mt-4 text-base leading-relaxed sm:text-lg ${sub}`}>{lang.tagline}</p>
          </div>
          <LangIcon slug={slug} className="h-20 w-20 shrink-0 sm:h-28 sm:w-28" />
        </div>

        <dl className={`mt-8 grid grid-cols-2 gap-4 border-t pt-6 sm:grid-cols-4 ${chip.split(' ')[0]}`}>
          {[
            [total, plural(total, ['урок', 'урока', 'уроков'])],
            [courseDuration(lang), 'видео'],
            [blocks.length, plural(blocks.length, ['блок', 'блока', 'блоков'])],
            [total, plural(total, ['практическое задание', 'практических задания', 'практических заданий'])],
          ].map(([v, l]) => (
            <div key={l}>
              <dt className="text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{v}</dt>
              <dd className={`mt-2 text-sm ${sub}`}>{l}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to={`/learn/${slug}/${startLesson.id}`}
            className="btn-primary btn-lg"
          >
            <Icon name="play" /> {ctaLabel}
            <span className="hidden opacity-60 sm:inline">· урок {startLesson.id}</span>
          </Link>
          <a href="#program" className="btn-ghost btn-lg">
            Смотреть программу
          </a>
        </div>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ОСНОВНАЯ КОЛОНКА */}
        <div className="min-w-0 space-y-12">
          {/* Чему научитесь */}
          <section>
            <h2 className="t-h2">Чему вы научитесь</h2>
            <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
              {lang.outcomes.map((o) => (
                <li key={o} className="flex items-start gap-3 border-t border-slate-800 py-3">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <span className="text-[15px] text-slate-200">{o}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              <span className="text-slate-200">Кому подойдёт: </span>
              {lang.audience}
            </p>
          </section>

          {/* Программа */}
          <section id="program" className="scroll-mt-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="t-h2">Программа курса</h2>
              <div className="flex rounded-lg border border-slate-800 p-1" role="tablist" aria-label="Фильтр уроков">
                {FILTERS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    onClick={() => setFilter(key)}
                    className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                      filter === key ? 'bg-surface-2 text-slate-100 shadow-[inset_0_0_0_1px_rgb(var(--c-line2))]' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {blocks.map((block, bi) => {
                const lessons = block.lessons.filter(visible)
                const blockDone = block.lessons.filter((l) => status[l.id] === 'done').length
                return (
                  <details key={block.name} open className="group card overflow-hidden">
                    <summary className="flex cursor-pointer list-none items-start gap-4 p-5 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                      <span className="w-6 shrink-0 pt-1 font-mono text-sm tabular-nums text-slate-500">{String(bi + 1).padStart(2, '0')}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-medium text-slate-100">{block.name}</span>
                        <span className="mt-0.5 block text-sm text-slate-400">{lang.blockInfo?.[block.name]}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>
                            {block.lessons.length} {plural(block.lessons.length, ['урок', 'урока', 'уроков'])}
                          </span>
                          <span className="flex items-center gap-1">
                            <Icon name="clock" className="h-3.5 w-3.5" /> {courseDuration(block.lessons)}
                          </span>
                          <span className={blockDone === block.lessons.length ? 'text-success' : ''}>
                            пройдено {blockDone} из {block.lessons.length}
                          </span>
                        </span>
                      </span>
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center text-slate-500 transition-transform duration-200 ease-out-soft group-open:rotate-45">
                        <Icon name="plus" className="h-4 w-4" />
                      </span>
                    </summary>

                    <ol className="divide-y divide-slate-800 border-t border-slate-800">
                      {lessons.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">В этом блоке нет уроков с таким статусом.</li>}
                      {lessons.map((lesson) => (
                        <LessonRow key={lesson.id} slug={slug} lesson={lesson} status={status[lesson.id]} isNext={next?.id === lesson.id} />
                      ))}
                    </ol>
                  </details>
                )
              })}
            </div>
          </section>
        </div>

        {/* БОКОВАЯ ПАНЕЛЬ */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <h3 className="text-sm font-medium text-slate-300">Ваш прогресс</h3>
            <div className="mt-4 flex items-center gap-4">
              <div className="relative">
                <ProgressRing pct={pct} />
                <span className="absolute inset-0 flex items-center justify-center font-mono text-base tabular-nums text-slate-100">{pct}%</span>
              </div>
              <div className="text-sm text-slate-400">
                <div className="mb-1 text-[28px] font-medium leading-none tabular-nums text-slate-100">
                  {doneCount} <span className="text-base font-normal text-slate-500">из {total}</span>
                </div>
                {plural(doneCount, ['урок пройден', 'урока пройдено', 'уроков пройдено'])}
              </div>
            </div>

            {doneCount > 0 && (
              <button type="button" onClick={() => setSharing(true)} className="btn-ghost btn-sm mt-4 w-full">
                <Icon name="share" /> Поделиться прогрессом
              </button>
            )}

            {next ? (
              <Link to={`/learn/${slug}/${next.id}`} className="group mt-5 block rounded-lg bg-muted p-4 transition-colors hover:bg-surface-2">
                <div className="text-xs text-slate-500">
                  {doneCount === 0 ? 'Первый урок' : 'Следующий урок'}
                </div>
                <div className="mt-1 font-medium text-slate-100">
                  {next.id}. {next.title}
                </div>
                <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                  <Icon name="clock" className="h-3.5 w-3.5" /> {next.videoMinutes} мин видео + задание
                </div>
                <span className="btn-primary btn-sm mt-3 w-full">
                  {ctaLabel} <span className="transition-transform duration-150 ease-out-soft group-hover:translate-x-0.5">→</span>
                </span>
              </Link>
            ) : (
              <div className="mt-5 rounded-lg bg-success/10 p-4 text-sm text-success">
                Курс пройден полностью
              </div>
            )}
          </div>

          <div className="card p-5">
            <h3 className="text-sm font-medium text-slate-300">Что понадобится</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" /> Только браузер — компилятор уже встроен
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" /> Без регистрации — прогресс хранится у вас
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" /> Около {Math.round(lang.lessons.reduce((s, l) => s + l.videoMinutes, 0) / total + 15)} минут на урок
              </li>
            </ul>
          </div>

          {channels.length > 0 && (
            <div className="card p-5">
              <h3 className="text-sm font-medium text-slate-300">Авторы видео</h3>
              <ul className="mt-3 space-y-2">
                {channels.map(([name, count]) => (
                  <li key={name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2 text-slate-300">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-medium text-slate-400">
                        {name.replace(/^[#\s]+/, '').charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500">
                      {count} {plural(count, ['урок', 'урока', 'уроков'])}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card p-5">
            <h3 className="text-sm font-medium text-slate-300">Другие курсы</h3>
            <div className="mt-3 space-y-2">
              {LANGUAGE_LIST.filter((l) => l.slug !== slug).map((l) => (
                <Link key={l.slug} to={`/learn/${l.slug}`} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-2">
                  <LangIcon slug={l.slug} className="h-8 w-8" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-100">{l.course}</span>
                    <span className="block text-xs text-slate-500">
                      {l.lessons.length} уроков · {courseDuration(l)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {sharing && (
        <ShareCard
          course={lang.course}
          pct={pct}
          done={doneCount}
          total={total}
          color={SHARE_COLOR[slug]}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  )
}

const SHARE_COLOR = { python: '#345c8c', java: '#804630', cpp: '#4c4c7a' }

// статус — тихий текст рядом с названием; «пройден» уже видно по галочке в номере
const STATUS = {
  started: { label: 'начат', cls: 'text-slate-500' },
}

function LessonRow({ slug, lesson, status, isNext }) {
  const st = STATUS[status]
  return (
    <li>
      <Link
        to={`/learn/${slug}/${lesson.id}`}
        className={`group flex gap-4 px-5 py-4 transition-colors hover:bg-surface-2 ${isNext ? 'bg-accent/[0.06]' : ''}`}
      >
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs tabular-nums transition-colors ${
            status === 'done'
              ? 'bg-success/15 text-success'
              : isNext
                ? 'bg-accent text-accent-ink'
                : 'border border-slate-700 text-slate-400 group-hover:border-slate-500 group-hover:text-slate-100'
          }`}
        >
          {status === 'done' ? <Icon name="check" className="h-4 w-4" /> : lesson.id}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-100">{lesson.title}</span>
            {st && <span className={`text-xs ${st.cls}`}>{st.label}</span>}
            {isNext && status !== 'done' && <span className="text-xs text-brand-400">следующий</span>}
          </span>
          <span className="mt-1 block text-sm leading-relaxed text-slate-400">{lesson.description}</span>
          <span className="mt-2 flex items-start gap-2 text-sm text-slate-300">
            <Icon name="task" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <span className="line-clamp-2">
              <span className="text-slate-500">Задание:</span> {lesson.task}
            </span>
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1.5 tabular-nums">
              <Icon name="video" className="h-3.5 w-3.5" /> {lesson.videoMinutes} мин
            </span>
            {lesson.videoChannel && <span className="truncate">{lesson.videoChannel}</span>}
            {lesson.stdin && (
              <span className="flex items-center gap-1">
                <Icon name="keyboard" className="h-3.5 w-3.5" /> с вводом данных
              </span>
            )}
          </span>
        </span>

        <span className="hidden self-center text-slate-600 transition-[color,transform] duration-150 ease-out-soft group-hover:translate-x-1 group-hover:text-slate-100 sm:block" aria-hidden>
          →
        </span>
      </Link>
    </li>
  )
}
