import { Link } from 'react-router-dom'
import { LANGUAGE_LIST, courseDuration, plural } from '../data/languages.js'
import { getCompleted } from '../lib/storage.js'
import HeroDemo from '../components/HeroDemo.jsx'
import LangIcon from '../components/LangIcon.jsx'
import Icon from '../components/Icon.jsx'

const STEPS = [
  ['/photos/step-video.jpg', 'Смотрите видео', 'Короткий урок от русскоязычного автора прямо на странице, без перехода на YouTube.'],
  ['/photos/step-code.jpg', 'Пишите код', 'Редактор и задание рядом с видео. Код запускается в браузере, ничего не нужно устанавливать.'],
  ['/photos/step-notes.jpg', 'Разбирайте ошибки', 'Помощник покажет строку с ошибкой и объяснит её по-русски. Решение можно сохранить в заметки.'],
]

const FAQ = [
  ['Нужен ли опыт программирования?', 'Нет. Курсы начинаются с первой программы и подходят тем, кто никогда не писал код.'],
  ['Нужно ли что-то устанавливать?', 'Нет. Код пишется и запускается прямо в браузере, на любом компьютере.'],
  ['С какого языка начать?', 'Если сомневаетесь — с Python: у него самый простой синтаксис. Java подойдёт тем, кто хочет в Android и бэкенд, C++ — в игры и олимпиады.'],
  ['Зачем регистрироваться?', 'Учиться можно без аккаунта. Он нужен только чтобы хранить заметки и сохранённый код в профиле.'],
]

/** Заголовок секции: слева крупный текст, справа — одно тихое действие (как у витрин продуктов) */
function SectionHead({ title, children, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-2xl">
        <h2 className="t-h2">{title}</h2>
        {children && <p className="t-lead mt-4">{children}</p>}
      </div>
      {action}
    </div>
  )
}

/** Карточка курса: логотип, название, описание, объём и прогресс */
function CourseCard({ lang }) {
  const done = getCompleted(lang.slug).size
  const total = lang.lessons.length
  const pct = Math.round((done / total) * 100)
  return (
    <Link
      to={`/learn/${lang.slug}`}
      className="group flex flex-col p-6 transition-colors duration-150 hover:bg-surface-2 sm:p-8"
    >
      <LangIcon slug={lang.slug} className="h-10 w-10" />
      <h3 className="t-h3 mt-10">{lang.course}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{lang.tagline}</p>
      <div className="mt-8 flex items-center justify-between gap-4 font-mono text-xs tabular-nums text-slate-500">
        <span>
          {total} {plural(total, ['урок', 'урока', 'уроков'])} · {courseDuration(lang)}
        </span>
        {done > 0 ? (
          <span className="text-slate-300">пройдено {pct}%</span>
        ) : (
          <span className="text-slate-500 transition-[color,transform] duration-150 ease-out-soft group-hover:translate-x-1 group-hover:text-slate-100" aria-hidden>
            →
          </span>
        )}
      </div>
    </Link>
  )
}

export default function Home() {
  return (
    <div className="pb-8">
      {/* Первый экран: что это и для кого, одно действие */}
      <section className="container-page pb-16 pt-20 sm:pt-28">
        <h1 className="t-display max-w-[15ch] sm:max-w-[21ch]">Python, Java и C++ с нуля — с подсказкой, где ошибка</h1>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
          <p className="t-lead max-w-[34rem]">
            Видеоуроки и редактор прямо в браузере. Помощник читает ваш код и объясняет ошибку простыми словами. Бесплатно и без
            регистрации.
          </p>
          <Link to="/duel" className="group text-sm text-slate-400 transition-colors hover:text-slate-100">
            <span className="text-slate-100">Новое:</span> дуэль с багом — найдите ошибку быстрее таймера{' '}
            <span className="inline-block transition-transform duration-150 ease-out-soft group-hover:translate-x-0.5">→</span>
          </Link>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Link to="/learn/python/1" className="btn-primary btn-lg">
            Начать первый урок
          </Link>
          <a href="#courses" className="text-sm text-slate-400 transition-colors hover:text-slate-100">
            Выбрать язык
          </a>
        </div>
      </section>

      {/* Витрина: экран урока целиком */}
      <section className="container-page">
        <HeroDemo />
      </section>

      {/* Курсы */}
      <section id="courses" className="container-page scroll-mt-20 pt-32">
        <SectionHead title="Три языка, один формат">
          В каждом курсе 17 уроков: видео, задание и проверка кода. Прогресс сохраняется в браузере.
        </SectionHead>
        <div className="mt-12 grid overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 md:grid-cols-3 md:divide-x md:divide-slate-800 max-md:divide-y max-md:divide-slate-800">
          {LANGUAGE_LIST.map((lang) => (
            <CourseCard key={lang.slug} lang={lang} />
          ))}
        </div>
      </section>

      {/* Как устроен урок */}
      <section className="container-page pt-32">
        <SectionHead
          title="Как устроен урок"
          action={
            <Link to="/learn/python/1" className="btn-ghost">
              Открыть урок
            </Link>
          }
        />
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map(([img, title, text], i) => (
            <li key={title} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
              <div className="aspect-[4/3] overflow-hidden">
                <img src={img} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
              <div className="p-6">
                <span className="font-mono text-xs tabular-nums text-slate-500">0{i + 1}</span>
                <h3 className="t-h3 mt-2">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Дуэль — большая фотография с текстом на спокойной части */}
      <section className="container-page pt-32">
        <div className="relative overflow-hidden rounded-[20px] border border-slate-800">
          <img src="/photos/together.jpg" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/10" />
          <div className="relative flex min-h-[420px] max-w-xl flex-col justify-end p-8 sm:p-12">
            <h2 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#f5f5f7] sm:text-[36px]">Дуэль с багом</h2>
            <p className="mt-4 text-lg leading-[1.55] text-white/75">
              Бот пишет код с нарочной ошибкой. Найдите неправильную строку за 20 секунд — и тренируйте глаз на баги, которые встречаются в
              настоящей работе.
            </p>
            <div className="mt-8">
              <Link to="/duel" className="btn btn-lg bg-white text-[#09090b] hover:opacity-90">
                Сыграть
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page grid gap-10 pt-32 lg:grid-cols-[1fr_2fr]">
        <h2 className="t-h2">Вопросы</h2>
        <div className="divide-y divide-slate-800 border-y border-slate-800">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium text-slate-100 [&::-webkit-details-marker]:hidden">
                {q}
                <Icon name="plus" className="h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ease-out-soft group-open:rotate-45" />
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-slate-400">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Финальный призыв */}
      <section className="container-page pt-32">
        <div className="flex flex-col items-start gap-8 border-t border-slate-800 pt-16 md:flex-row md:items-end md:justify-between">
          <h2 className="t-h1 max-w-[16ch]">Первая программа — в первом же уроке</h2>
          <Link to="/learn/python/1" className="btn-primary btn-lg">
            Начать с Python
          </Link>
        </div>
      </section>
    </div>
  )
}
