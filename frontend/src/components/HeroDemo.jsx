import { useEffect, useState } from 'react'
import LineMark from './LineMark.jsx'
import Icon from './Icon.jsx'

/*
 * Витрина продукта на главной — экран урока целиком: видео, редактор, помощник.
 * Код «печатается», запускается, падает с ошибкой, помощник ставит пометку на полях.
 * Окно всегда тёмное — в обеих темах это «экран», а не страница.
 */
const LINES = [
  { t: 'name = input()', c: 'text-[#e6e6ea]' },
  { t: 'age = int(input())', c: 'text-[#e6e6ea]' },
  { t: '', c: '' },
  { t: 'print("Привет, " + name)', c: 'text-[#e6e6ea]' },
  { t: 'print("Через год вам", age + 1)', c: 'text-[#e6e6ea]' },
  { t: 'print(usr_name)', c: 'text-[#e6e6ea]' },
]
const FULL = LINES.map((l) => l.t).join('\n')
const ERROR_LINE = 6

const TABS = ['Урок', 'Задание', 'Заметки']

export default function HeroDemo() {
  const [typed, setTyped] = useState(0)
  const [phase, setPhase] = useState('typing') // typing → running → error → ai

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTyped(FULL.length)
      setPhase('ai')
      return
    }
    let timer
    if (phase === 'typing') {
      if (typed < FULL.length) timer = setTimeout(() => setTyped((n) => n + 1), 38)
      else timer = setTimeout(() => setPhase('running'), 500)
    } else if (phase === 'running') timer = setTimeout(() => setPhase('error'), 900)
    else if (phase === 'error') timer = setTimeout(() => setPhase('ai'), 1000)
    else if (phase === 'ai')
      timer = setTimeout(() => {
        setTyped(0)
        setPhase('typing')
      }, 6500)
    return () => clearTimeout(timer)
  }, [typed, phase])

  const shown = FULL.slice(0, typed).split('\n')
  const highlight = phase === 'ai'
  const failed = phase === 'error' || phase === 'ai'

  return (
    <div className="overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0c0c0f] text-left text-[#e6e6ea] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)]">
      {/* шапка окна: курс и прогресс */}
      <div className="flex h-12 items-center gap-3 border-b border-white/[0.08] px-4 text-[13px]">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        <span className="ml-2 text-white/45">Python</span>
        <span className="text-white/25">/</span>
        <span className="truncate text-white/85">Урок 3 · Ввод данных</span>
        <span className="ml-auto hidden items-center gap-1 sm:flex" aria-hidden>
          {Array.from({ length: 17 }, (_, i) => (
            <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < 2 ? 'bg-[#4cc38a]' : i === 2 ? 'bg-[#3a6ae0]' : 'bg-white/15'}`} />
          ))}
        </span>
      </div>

      <div className="grid lg:h-[500px] lg:grid-cols-[1fr_1.15fr_0.95fr]">
        {/* видео и задание */}
        <div className="hidden flex-col border-r border-white/[0.08] lg:flex">
          <div className="relative aspect-video overflow-hidden">
            <img src="/photos/hero-laptop.jpg" alt="" className="h-full w-full object-cover" loading="eager" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0c0c0f]">
              <Icon name="play" className="ml-0.5 h-5 w-5" />
            </span>
            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 text-xs">
              <span className="leading-snug text-white/90">Ввод данных: функция input()</span>
              <span className="shrink-0 font-mono text-white/70">22:04</span>
            </div>
          </div>
          <div className="flex gap-4 border-b border-white/[0.08] px-4 text-[13px]">
            {TABS.map((t, i) => (
              <span key={t} className={`py-3 ${i === 1 ? 'text-white shadow-[inset_0_-2px_0_#f5f5f7]' : 'text-white/45'}`}>
                {t}
              </span>
            ))}
          </div>
          <p className="px-4 py-4 text-[13px] leading-relaxed text-white/65">
            Программа читает имя и возраст из поля «Ввод». Переведите возраст в int и выведите, сколько лет будет через год.
          </p>
        </div>

        {/* редактор */}
        <div className="flex min-h-[340px] flex-col border-white/[0.08] lg:border-r">
          <div className="flex h-11 items-center gap-2 border-b border-white/[0.08] px-4">
            <span className="font-mono text-xs text-white/55">main.py</span>
            <span
              className={`ml-auto rounded-md px-2.5 py-1 text-xs font-medium text-white transition-[transform,background-color] duration-150 ease-out-soft ${
                phase === 'running' ? 'scale-[0.97] bg-[#2f5bc8]' : 'bg-[#3a6ae0]'
              }`}
            >
              {phase === 'running' ? 'Запуск…' : 'Запустить'}
            </span>
          </div>
          <div className="flex-1 py-3 font-mono text-[13px] leading-6">
            {LINES.map((line, i) => {
              const text = shown[i]
              const isErr = highlight && i + 1 === ERROR_LINE
              return (
                <div key={i} className={`relative flex pr-4 transition-colors duration-500 ${isErr ? 'bg-[#e5484d]/[0.14]' : ''}`}>
                  {/* пометка на полях — красная черта, как ручкой учителя */}
                  <span
                    className={`absolute bottom-1 left-2 top-1 w-[3px] rounded-full bg-[#e5484d] transition-opacity duration-300 ${
                      isErr ? 'opacity-100' : 'opacity-0'
                    }`}
                    aria-hidden
                  />
                  <span className={`w-10 shrink-0 select-none pr-3 text-right tabular-nums ${isErr ? 'text-[#ff9b9e]' : 'text-white/30'}`}>{i + 1}</span>
                  <span className={`whitespace-pre ${line.c}`}>
                    {text ?? ''}
                    {phase === 'typing' && i === shown.length - 1 && <span className="caret">▍</span>}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="min-h-[88px] border-t border-white/[0.08] bg-black/30 px-4 py-3 font-mono text-xs leading-5">
            <div className="mb-1 font-sans text-[11px] text-white/40">Вывод</div>
            {failed ? (
              <div className="fade-in">
                <div className="text-white/80">Привет, Аня</div>
                <div className="text-white/80">Через год вам 15</div>
                <div className="text-[#ff9b9e]">NameError: name 'usr_name' is not defined</div>
              </div>
            ) : (
              <span className="text-white/40">$ python main.py</span>
            )}
          </div>
        </div>

        {/* помощник */}
        <div className="flex flex-col border-t border-white/[0.08] lg:border-t-0">
          <div className="flex h-11 items-center border-b border-white/[0.08] px-4 text-[13px] text-white/85">Спросите Бита</div>
          <div className="flex flex-1 flex-col gap-3 p-4 text-[13px] leading-relaxed">
            <div className="ml-auto max-w-[85%] rounded-xl bg-white/[0.07] px-3 py-2 text-white/85">Почему программа падает в конце?</div>
            <div
              className={`rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 transition-[opacity,transform] duration-300 ease-out-soft ${
                highlight ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
              }`}
            >
              <div className="mb-2 flex items-center gap-2 text-xs text-white/45">
                Бит
                <LineMark line={ERROR_LINE} className="ml-auto !text-[#ff9b9e]" />
              </div>
              <p className="text-white/80">
                Переменной <code className="font-mono text-white">usr_name</code> нет. Имя вы сохранили в{' '}
                <code className="font-mono text-white">name</code> — используйте её.
              </p>
            </div>
            <div className="mt-auto flex gap-2">
              <span className="rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-[#0c0c0f]">Найти ошибку</span>
              <span className="rounded-md border border-white/[0.12] px-2.5 py-1.5 text-xs text-white/75">Исправить за меня</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
