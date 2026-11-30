const STACK = [
  ['React + Vite', 'SPA-фронтенд'],
  ['Monaco Editor', 'редактор кода (движок VS Code)'],
  ['Tailwind CSS', 'стилизация'],
  ['FastAPI', 'бэкенд-прокси'],
  ['Judge0', 'безопасный запуск кода в sandbox'],
  ['Gemini / Ollama', 'AI-анализ ошибок'],
]

export default function About() {
  return (
    <div className="container-page pb-8 pt-20">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <div>
          <span className="text-sm text-slate-500">О проекте</span>
          <h1 className="t-h1 mt-3 max-w-[16ch]">Бесплатная школа программирования в браузере</h1>
        </div>
        <div className="space-y-4 text-lg leading-[1.55] text-slate-400">
          <p>
            Выберите Python, Java или C++ и пройдите курс: смотрите видео, пишите код в онлайн-компиляторе и получайте помощь от
            AI-помощника, который видит ваш код, находит ошибки и подсвечивает проблемную строку.
          </p>
          <p>Проект создан для начинающих, которые хотят учиться бесплатно и с живой обратной связью прямо в редакторе.</p>
        </div>
      </div>

      <div className="mt-16 overflow-hidden rounded-[20px] border border-slate-800">
        <img src="/photos/together.jpg" alt="" className="aspect-[21/9] w-full object-cover" />
      </div>

      <section className="grid gap-10 pt-24 lg:grid-cols-[1fr_2fr]">
        <h2 className="t-h2">Технологии</h2>
        <dl className="grid overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 sm:grid-cols-2">
          {STACK.map(([name, desc], i) => (
            <div
              key={name}
              className={`px-6 py-5 ${i % 2 === 0 ? 'sm:border-r sm:border-slate-800' : ''} ${i < STACK.length - 2 ? 'border-b border-slate-800' : i === STACK.length - 2 ? 'max-sm:border-b max-sm:border-slate-800' : ''}`}
            >
              <dt className="font-medium text-slate-100">{name}</dt>
              <dd className="mt-1 text-sm text-slate-400">{desc}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-10 pt-24 lg:grid-cols-[1fr_2fr]">
        <h2 className="t-h2">Контакты</h2>
        <div>
          <a href="https://github.com/" target="_blank" rel="noreferrer" className="btn-ghost">
            GitHub
          </a>
          <p className="mt-3 text-xs text-slate-500">Ссылки на репозиторий и контакты — замените на свои в src/pages/About.jsx</p>
        </div>
      </section>
    </div>
  )
}
