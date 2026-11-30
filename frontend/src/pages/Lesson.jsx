import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { getLanguage, getLesson } from '../data/languages.js'
import { runCode } from '../lib/api.js'
import { clearSavedCode, getCompleted, getSavedCode, recordActivity, saveCode, setCompleted } from '../lib/storage.js'
import { useAuth } from '../lib/auth.jsx'
import VideoPlayer from '../components/VideoPlayer.jsx'
import CodeEditor from '../components/CodeEditor.jsx'
import ChatPanel from '../components/ChatPanel.jsx'
import LessonNav from '../components/LessonNav.jsx'
import LangIcon from '../components/LangIcon.jsx'
import SaveNoteModal from '../components/SaveNoteModal.jsx'
import { mascot } from '../lib/mascot.js'
import Icon from '../components/Icon.jsx'

// three.js тяжёлый — грузим маскота отдельным чанком
const Mascot = lazy(() => import('../components/Mascot.jsx'))

const FILE_NAMES = { python: 'main.py', java: 'Main.java', cpp: 'main.cpp' }
const OUTPUT_KEY = 'freeteach:output-height'

export default function Lesson() {
  const { lang: slug, lessonId } = useParams()
  const lang = getLanguage(slug)
  const lesson = getLesson(slug, lessonId)
  if (!lang) return <Navigate to="/" replace />
  if (!lesson) return <Navigate to={`/learn/${slug}`} replace />
  // key сбрасывает всё состояние при переходе на другой урок
  return <LessonView key={`${slug}-${lesson.id}`} lang={lang} lesson={lesson} />
}

/** Заголовок панели с номером шага — подсказывает порядок работы */
function StepHeader({ n, title, hint, children }) {
  return (
    <div className="flex min-h-[48px] shrink-0 items-center gap-3 border-b border-slate-800 px-3 py-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border border-slate-700 font-mono text-[11px] text-slate-400">
        {n}
      </span>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-slate-100">{title}</div>
        {hint && <div className="truncate text-xs text-slate-500">{hint}</div>}
      </div>
      {children && <div className="ml-auto flex shrink-0 items-center gap-1.5">{children}</div>}
    </div>
  )
}

function LessonView({ lang, lesson }) {
  const editorRef = useRef(null)
  const chatRef = useRef(null)
  const editorSectionRef = useRef(null)
  const navigate = useNavigate()
  const { user } = useAuth()
  const [savingNote, setSavingNote] = useState(false)
  const [code, setCode] = useState(() => getSavedCode(lang.slug, lesson.id, lesson.starterCode) ?? lesson.starterCode)
  const [stdin, setStdin] = useState(lesson.stdin ?? '')
  const [showStdin, setShowStdin] = useState(Boolean(lesson.stdin))
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(() => getCompleted(lang.slug).has(lesson.id))
  const [outputH, setOutputH] = useState(() => {
    try {
      return Number(localStorage.getItem(OUTPUT_KEY)) || 190
    } catch {
      return 190
    }
  })

  const codeRef = useRef(code)
  codeRef.current = code

  useEffect(() => {
    document.title = `${lesson.title} · ${lang.name} · FreeTeach`
    window.scrollTo(0, 0)
  }, [lang, lesson])

  // автосохранение черновика
  useEffect(() => {
    const t = setTimeout(() => saveCode(lang.slug, lesson.id, lesson.starterCode, code), 400)
    return () => clearTimeout(t)
  }, [code, lang.slug, lesson.id, lesson.starterCode])

  const handleRun = useCallback(async () => {
    setRunning(true)
    editorRef.current?.clearHighlight()
    try {
      const res = await runCode({ language: lang.slug, code: codeRef.current, stdin })
      setResult(res)
      recordActivity()
      if (res.stderr || res.compile_output) {
        mascot.setMood('alert')
        mascot.say('Ошибка. Жми «Найти ошибку» или «Исправить»', 4000)
      } else {
        mascot.setMood('happy')
        mascot.hop()
        mascot.say('Работает', 2500)
        setTimeout(() => mascot.state.mood === 'happy' && mascot.setMood('idle'), 1500)
      }
    } catch (e) {
      setResult({ stdout: '', stderr: e.message, status: 'Ошибка соединения', failed: true })
      mascot.say('Сервер не отвечает', 3000)
    } finally {
      setRunning(false)
    }
  }, [lang.slug, stdin])

  function handleReset() {
    if (!window.confirm('Вернуть исходный код урока? Ваши изменения пропадут.')) return
    clearSavedCode(lang.slug, lesson.id, lesson.starterCode)
    setCode(lesson.starterCode)
    setResult(null)
    editorRef.current?.clearHighlight()
  }

  function openSaveNote() {
    if (!user) {
      navigate('/login', { state: { from: `/learn/${lang.slug}/${lesson.id}` } })
      return
    }
    setSavingNote(true)
  }

  function markDone(value = !done) {
    setCompleted(lang.slug, lesson.id, value)
    setDone(value)
    if (value) recordActivity()
  }

  // перетаскивание границы между редактором и выводом
  function startResize(e) {
    e.preventDefault()
    const section = editorSectionRef.current
    if (!section) return
    const startY = e.clientY
    const startH = outputH
    const max = section.getBoundingClientRect().height - 160
    let h = startH
    function move(ev) {
      h = Math.max(80, Math.min(max, startH + (startY - ev.clientY)))
      setOutputH(h)
    }
    function up() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      try {
        localStorage.setItem(OUTPUT_KEY, String(Math.round(h)))
      } catch {
        /* ignore */
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const errorText = result && !result.failed ? [result.compile_output, result.stderr].filter(Boolean).join('\n') : ''
  const success = result && !result.failed && !errorText

  // подсветить строку с ошибкой и отправить туда маскота
  const highlight = useCallback((line) => {
    editorRef.current?.highlightLine(line)
    mascot.goTo(() => editorRef.current?.getLineAnchor(line) ?? null, { mood: 'alert', say: `Ошибка здесь, строка ${line}` })
  }, [])

  // применить код от AI (исправление или откат)
  const applyCode = useCallback((newCode, changedLines) => {
    editorRef.current?.applyCode(newCode, changedLines)
    setResult(null)
    const first = changedLines[0]
    if (first) mascot.goTo(() => editorRef.current?.getLineAnchor(first) ?? null, { mood: 'happy' })
  }, [])
  const getCode = useCallback(() => codeRef.current, [])

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 px-4 pt-3 xl:h-[calc(100dvh-3.5rem)] xl:min-h-[640px] xl:overflow-hidden">
      {/* Заголовок урока */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/learn/${lang.slug}`}
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-100"
            title="Вернуться к списку уроков"
          >
            <LangIcon slug={lang.slug} className="h-4 w-4" /> ← {lang.name} · все уроки
          </Link>
          <h1 className="mt-1 truncate text-xl font-medium tracking-[-0.01em] sm:text-2xl">
            <span className="text-slate-500">Урок {lesson.id}.</span> {lesson.title}
          </h1>
        </div>
      </div>

      {/* Три панели: видео / редактор / чат */}
      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,0.85fr)]">
        {/* 1. Видео и задание */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <StepHeader n="1" title="Смотрите видео" hint="Потом выполните задание ниже" />
          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-3">
            <VideoPlayer
              youtubeId={lesson.youtubeId}
              videoTitle={lesson.videoTitle}
              videoChannel={lesson.videoChannel}
              title={lesson.title}
              searchQuery={`${lang.name} ${lesson.title} урок`}
            />
            <div className="px-1 pt-1">
              <h2 className="text-xs text-slate-500">О чём урок</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{lesson.description}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-muted p-3">
              <h2 className="flex items-center gap-2 text-xs text-slate-400">
                <Icon name="task" className="h-4 w-4 text-slate-500" /> Задание
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-100">{lesson.task}</p>
            </div>
          </div>
        </section>

        {/* 2. Редактор и вывод */}
        <section
          ref={editorSectionRef}
          className="flex min-h-[600px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 xl:min-h-0"
        >
          <StepHeader n="2" title="Пишите код" hint={`${FILE_NAMES[lang.slug]} · запуск: Ctrl + Enter`}>
            <button
              type="button"
              onClick={openSaveNote}
              title="Сохранить этот код в профиль как заметку"
              className="btn btn-sm text-slate-400 hover:bg-surface-2 hover:text-slate-100"
            >
              <Icon name="bookmark" /> В профиль
            </button>
            <button
              type="button"
              onClick={() => setShowStdin((s) => !s)}
              title="Данные, которые программа прочитает через input() / Scanner / cin"
              className={`btn btn-sm ${showStdin ? 'bg-surface-2 text-slate-100' : 'text-slate-400 hover:bg-surface-2 hover:text-slate-100'}`}
            >
              <Icon name="keyboard" /> Ввод{stdin.trim() && <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Вернуть исходный код урока"
              className="btn btn-sm text-slate-400 hover:bg-surface-2 hover:text-slate-100"
            >
              <Icon name="reset" /> Сбросить
            </button>
            <button type="button" onClick={handleRun} disabled={running} title="Запустить код (Ctrl + Enter)" className="btn-accent h-8 px-3.5 text-sm">
              {running ? (
                <>
                  <span className="spinner" /> Запуск…
                </>
              ) : (
                <>
                  <Icon name="play" /> Запустить
                </>
              )}
            </button>
          </StepHeader>

          <div className="min-h-[220px] flex-1">
            <CodeEditor ref={editorRef} language={lang.monaco} value={code} onChange={setCode} onRun={handleRun} />
          </div>

          {showStdin && (
            <div className="shrink-0 border-t border-slate-800 bg-slate-950/40 px-3 py-2">
              <label className="flex items-center justify-between text-xs text-slate-400" htmlFor="stdin">
                <span>Входные данные — каждое значение с новой строки или через пробел</span>
                <button type="button" onClick={() => setShowStdin(false)} className="text-slate-500 hover:text-slate-100" aria-label="Скрыть ввод">
                  <Icon name="x" />
                </button>
              </label>
              <textarea
                id="stdin"
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                rows={2}
                placeholder="Например: 5"
                className="mt-2 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-sm focus:border-accent focus:outline-none"
              />
            </div>
          )}

          {/* ручка для изменения высоты вывода */}
          <div
            role="separator"
            aria-orientation="horizontal"
            title="Потяните, чтобы изменить размер"
            onPointerDown={startResize}
            className="group flex h-2.5 shrink-0 cursor-row-resize items-center justify-center border-t border-slate-800 bg-slate-900 hover:bg-slate-800"
          >
            <span className="h-1 w-10 rounded-full bg-slate-700 transition-colors group-hover:bg-slate-500" />
          </div>

          {/* вывод программы */}
          <div className="flex shrink-0 flex-col bg-slate-950" style={{ height: outputH }}>
            <div className="flex shrink-0 items-center gap-2 px-3 pt-2 text-xs">
              <span className="text-slate-500">Вывод</span>
              {result && !running && (
                <span className={`font-mono tabular-nums ${success ? 'text-success' : 'text-danger'}`}>
                  {success ? '✓ ' : '✕ '}
                  {result.status}
                  {result.time != null && ` · ${result.time} с`}
                </span>
              )}
              {result && !running && (
                <button type="button" onClick={() => setResult(null)} className="ml-auto text-slate-500 transition-colors hover:text-slate-100">
                  Очистить
                </button>
              )}
            </div>
            <div className="scrollbar-thin flex-1 overflow-auto px-3 pb-3 pt-1.5 font-mono text-sm">
              {!result && !running && <span className="text-slate-600">Нажмите «Запустить» — здесь появится результат программы</span>}
              {running && <span className="animate-pulse text-slate-500">Компиляция и запуск…</span>}
              {result && !running && (
                <>
                  {result.stdout && <pre className="whitespace-pre-wrap text-slate-200">{result.stdout}</pre>}
                  {(errorText || result.failed) && <pre className="whitespace-pre-wrap text-danger">{errorText || result.stderr}</pre>}
                  {!result.stdout && !errorText && !result.failed && <span className="text-slate-600">(программа ничего не вывела)</span>}
                  {errorText && (
                    <div className="mt-3 flex flex-wrap gap-2 font-sans">
                      <button type="button" onClick={() => chatRef.current?.findError()} className="btn-primary btn-sm">
                        <Icon name="search" /> Найти ошибку с AI
                      </button>
                      <button type="button" onClick={() => chatRef.current?.fix()} className="btn-ghost btn-sm">
                        <Icon name="wrench" /> Исправить за меня
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* 3. AI-чат */}
        <section className="min-h-[480px] xl:min-h-0">
          <ChatPanel
            ref={chatRef}
            language={lang.slug}
            getCode={getCode}
            lastError={errorText}
            onHighlight={highlight}
            onApplyCode={applyCode}
            resetKey={`${lang.slug}-${lesson.id}`}
          />
        </section>
      </div>

      <LessonNav lang={lang.slug} lessons={lang.lessons} currentId={lesson.id} done={done} onMarkDone={markDone} />

      <Suspense fallback={null}>
        <Mascot />
      </Suspense>

      {savingNote && (
        <SaveNoteModal
          title={lesson.title}
          code={codeRef.current}
          language={lang.slug}
          onClose={() => setSavingNote(false)}
          onSaved={() => {
            setSavingNote(false)
            mascot.setMood('happy')
            mascot.say('Сохранил в профиль', 2500)
            setTimeout(() => mascot.state.mood === 'happy' && mascot.setMood('idle'), 2000)
          }}
        />
      )}
    </div>
  )
}
