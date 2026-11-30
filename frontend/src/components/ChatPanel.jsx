import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { askAI } from '../lib/api.js'
import { changedNewLines, compactDiff, diffLines } from '../lib/diff.js'
import { mascot, onTopOf } from '../lib/mascot.js'
import { speak } from '../lib/tts.js'
import Icon from './Icon.jsx'
import LineMark from './LineMark.jsx'

const WELCOME = {
  role: 'assistant',
  text: 'Привет, я Бит — AI-помощник. Запусти код: если будет ошибка, жми «Найти ошибку», и я покажу нужную строку. «Исправить» предложит исправленный код, а применить его решаешь ты.',
  revealStep: 99, // приветствие не нужно открывать по шагам — показываем целиком сразу
}

const FIX_PROMPT = 'Исправь ошибку в моём коде.'

// Сокращения, после точки в которых предложение не заканчивается
const ABBR = new Set([
  'т', 'е', 'к', 'д', 'п', 'др', 'пр', 'см', 'ср', 'напр', 'стр', 'гл', 'рис', 'им', 'тыс', 'млн', 'млрд',
  'руб', 'коп', 'мин', 'сек', 'макс', 'прим', 'eg', 'ie', 'etc', 'vs', 'e', 'g', 'i',
])
const CLOSERS = '»"\')]”’'
const MIN_CHUNK = 20 // слишком короткие куски («Отлично!») приклеиваются к следующему

/** Можно ли считать позицию i (знак .!?…) концом предложения */
function isSentenceEnd(text, i) {
  const ch = text[i]
  let j = i + 1
  while (j < text.length && '.!?…'.includes(text[j])) j++ // «...», «?!»
  while (j < text.length && CLOSERS.includes(text[j])) j++
  if (j < text.length && !/\s/.test(text[j])) return -1 // «3.14», «obj.method», «a.b»
  // следующее слово с маленькой буквы — предложение продолжается («т. е. строка…»)
  const next = text.slice(j).match(/^\s*(\S)/)
  if (next && /[a-zа-яё]/.test(next[1])) return -1
  if (ch === '.') {
    const word = text.slice(0, i).match(/([\p{L}\d]+)$/u)?.[1] || ''
    if (ABBR.has(word.toLowerCase())) return -1
    if (word.length === 1 && /\p{L}/u.test(word)) return -1 // инициалы, «x.»
    // маркер нумерованного списка в начале строки: «1. Сделайте…»
    if (/^\d+$/.test(word) && /(^|\n)\s*\d+$/.test(text.slice(0, i))) return -1
  }
  return j
}

/**
 * Делит объяснение AI на смысловые шаги для пошагового разбора.
 * Возвращает куски исходного текста (с сохранёнными переносами строк), склейка которых = весь текст.
 * Не режет внутри `кода` и ```блоков```, после сокращений, чисел и маркеров списка;
 * фразу с двоеточием на конце держит вместе с продолжением, короткие обрывки — со следующим куском.
 */
function splitSentences(text) {
  text = text || ''
  const cuts = []
  let inCode = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '`') {
      inCode = !inCode
      continue
    }
    if (inCode) continue
    let end = -1
    if ('.!?…'.includes(ch)) {
      end = isSentenceEnd(text, i)
      if (end !== -1) i = end - 1
    } else if (ch === '\n') {
      // абзац или новый пункт списка — тоже граница, если строка до него не кончается двоеточием
      const before = text.slice(0, i).trimEnd()
      const after = text.slice(i + 1)
      if (before && !before.endsWith(':') && (/^\s*\n/.test(after) || /^\s*([-*•]|\d+[.)])\s/.test(after))) end = i
    }
    if (end > 0) cuts.push(end)
  }

  const raw = []
  let start = 0
  for (const c of [...new Set(cuts)].sort((a, b) => a - b)) {
    if (c > start) raw.push(text.slice(start, c))
    start = c
  }
  if (start < text.length) raw.push(text.slice(start))

  // склеиваем: «…:» + продолжение, короткие обрывки + следующий кусок
  const chunks = []
  let buf = ''
  for (const part of raw) {
    buf += part
    const t = buf.trim()
    if (!t) continue
    if (t.endsWith(':') || t.length < MIN_CHUNK) continue
    chunks.push(buf)
    buf = ''
  }
  if (buf.trim()) {
    if (chunks.length && buf.trim().length < MIN_CHUNK) chunks[chunks.length - 1] += buf
    else chunks.push(buf)
  }
  return chunks.length ? chunks : [text]
}

/** Полностью ли раскрыт пошаговый разбор — от этого зависит, показывать ли карточку исправления */
function revealedFully(m) {
  const total = splitSentences(m.text).length
  return (m.revealStep ?? 1) >= total
}

/**
 * Панель AI-чатбота. Видит текущий код и последнюю ошибку запуска.
 * Props:
 *   language, getCode()          — текущий код
 *   lastError                    — stderr / compile_output последнего запуска
 *   onHighlight(line)            — подсветить строку с ошибкой (и отправить туда маскота)
 *   onApplyCode(code, lines)     — заменить код в редакторе, lines — изменённые строки
 *   resetKey                     — при смене урока чат очищается
 */
const ChatPanel = forwardRef(function ChatPanel({ language, getCode, lastError, onHighlight, onApplyCode, resetKey }, ref) {
  const [messages, setMessages] = useState([WELCOME])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const listRef = useRef(null)
  const panelRef = useRef(null)
  const msgRefs = useRef(new Map())
  const loadingRef = useRef(null)

  useEffect(() => {
    setMessages([WELCOME])
    setInput('')
  }, [resetKey])

  // «дом» маскота — правый верхний угол панели чата
  useEffect(() => {
    mascot.setHome(onTopOf(panelRef.current, 'right', 44))
    return () => mascot.reset()
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  // кнопки в панели вывода вызывают чат напрямую
  useImperativeHandle(ref, () => ({
    findError: () => send(lastError ? 'Найди ошибку в моём коде и объясни, как её исправить.' : 'Проверь мой код: есть ли в нём ошибки или что можно улучшить?'),
    fix: () => send(FIX_PROMPT, { fix: true }),
  }))

  function setMsg(idx, patch) {
    setMessages((ms) => ms.map((m, i) => (i === idx ? { ...m, ...patch } : m)))
  }

  async function send(text, { fix = false } = {}) {
    const question = text.trim()
    if (!question || loading) return
    const history = messages
      .filter((m) => m !== WELCOME && !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }))
    const codeAtRequest = getCode()

    setMessages((m) => [...m, { role: 'user', text: question }])
    setInput('')
    setLoading(true)
    mascot.setMood('thinking')
    mascot.say(fix ? 'Чиню код…' : 'Думаю…', 20000)
    // прыгаем на индикатор загрузки, когда он появится
    requestAnimationFrame(() => loadingRef.current && mascot.goTo(onTopOf(loadingRef.current, 'left', 40)))

    try {
      const res = await askAI({ language, code: codeAtRequest, error: lastError || '', message: question, history, fix })
      const line = Number.isInteger(res.line) && res.line > 0 ? res.line : null
      const fixedCode = res.fixed_code || null
      const diff = fixedCode ? diffLines(codeAtRequest, fixedCode) : null
      const newIdx = messages.length + 1
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: res.explanation, line, fixedCode, diff, baseCode: codeAtRequest, status: fixedCode ? 'pending' : null, revealStep: 1 },
      ])

      if (line) {
        onHighlight(line)
      } else {
        mascot.setMood(fixedCode ? 'alert' : 'idle')
        mascot.say(fixedCode ? 'Посмотри исправление ниже' : 'Готово', 2500)
        requestAnimationFrame(() => {
          const el = msgRefs.current.get(newIdx)
          if (el) mascot.goTo(onTopOf(el, 'right', 40))
        })
      }
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', text: e.message, isError: true }])
      mascot.setMood('idle')
      mascot.say('Не получилось связаться с AI', 3000)
    } finally {
      setLoading(false)
    }
  }

  function applyFix(idx) {
    const m = messages[idx]
    if (!m?.fixedCode) return
    const current = getCode()
    if (current !== m.baseCode && !window.confirm('Код изменился после ответа AI. Всё равно заменить его исправленной версией?')) return
    const lines = changedNewLines(m.diff)
    onApplyCode(m.fixedCode, lines)
    setMsg(idx, { status: 'applied', prevCode: current })
    mascot.setMood('happy')
    mascot.say('Исправил. Теперь запусти код', 3500)
    setTimeout(() => mascot.state.mood === 'happy' && mascot.setMood('idle'), 2500)
  }

  function revertFix(idx) {
    const m = messages[idx]
    if (!m?.prevCode && m?.prevCode !== '') return
    onApplyCode(m.prevCode, [])
    setMsg(idx, { status: 'pending' })
    mascot.setMood('idle')
    mascot.say('Вернул как было', 2000)
  }

  return (
    <div ref={panelRef} className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="flex min-h-[48px] shrink-0 items-center gap-3 border-b border-slate-800 px-3 py-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border border-slate-700 font-mono text-[11px] text-slate-400">3</span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 truncate text-sm font-medium text-slate-100">
            Спросите Бита
            {loading && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-400" title="Думает…" />}
          </h2>
          <div className="truncate text-xs text-slate-500">AI-помощник видит ваш код и последнюю ошибку</div>
        </div>
        <button type="button" onClick={() => setMessages([WELCOME])} title="Очистить переписку" className="ml-auto flex items-center gap-1.5 text-xs text-slate-500 transition-colors hover:text-slate-100">
          <Icon name="trash" className="h-3.5 w-3.5" /> Очистить
        </button>
      </div>

      <div ref={listRef} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-4 pt-8">
        {messages.map((m, i) => (
          <div key={i} className={`fade-in flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              ref={(el) => (el ? msgRefs.current.set(i, el) : msgRefs.current.delete(i))}
              className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-brand-600 text-white'
                  : m.isError
                    ? 'border border-danger/40 bg-danger/10 text-danger'
                    : 'bg-surface-2 text-slate-100'
              }`}
            >
              {m.line && (
                <LineMark
                  as="button"
                  type="button"
                  line={m.line}
                  title="Показать строку в редакторе"
                  onClick={() => onHighlight(m.line)}
                  className="mb-2 rounded-md px-1 py-0.5 -mx-1 transition-colors hover:bg-danger/10"
                />
              )}
              {m.role === 'assistant' && !m.isError ? (
                <AssistantText text={m.text} step={m.revealStep ?? 1} onAdvance={(n) => setMsg(i, { revealStep: n })} />
              ) : (
                <div>{m.text}</div>
              )}
              {m.fixedCode && revealedFully(m) && <FixCard msg={m} onApply={() => applyFix(i)} onRevert={() => revertFix(i)} />}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div ref={loadingRef} className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-slate-400">
              <span className="animate-pulse">Анализирую код…</span>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-800 p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              send(lastError ? 'Найди ошибку в моём коде и объясни, как её исправить.' : 'Проверь мой код: есть ли в нём ошибки или что можно улучшить?')
            }
            title={lastError ? 'AI найдёт строку с ошибкой и объяснит её' : 'AI проверит код на ошибки и подскажет, что улучшить'}
            className={`btn-sm ${lastError ? 'btn-primary' : 'btn-ghost'}`}
          >
            <Icon name="search" /> {lastError ? 'Найти ошибку' : 'Проверить код'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => send(FIX_PROMPT, { fix: true })}
            title="AI предложит исправленный код — вы увидите изменения и сами решите, применять ли"
            className="btn-ghost btn-sm"
          >
            <Icon name="wrench" /> Исправить за меня
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => send('Объясни простыми словами, что делает этот код, построчно.')}
            title="AI объяснит код построчно простыми словами"
            className="btn-ghost btn-sm"
          >
            <Icon name="bulb" /> Объяснить код
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const wantsFix = /исправ|почин|fix/i.test(input)
            send(input, { fix: wantsFix })
          }}
          className="flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ваш вопрос, например: зачем нужен return?"
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm transition-colors focus:border-accent focus:outline-none"
          />
          <button type="submit" disabled={loading || !input.trim()} title="Отправить (Enter)" className="btn-inverse px-3 py-2 text-sm">
            <Icon name="send" />
          </button>
        </form>
      </div>
    </div>
  )
})

export default ChatPanel

/**
 * Разбор ответа AI по шагам: сначала только первое предложение (подсказка),
 * дальше — по клику, предложение за предложением. Плюс кнопка «озвучить».
 */
function AssistantText({ text, step, onAdvance }) {
  const [speaking, setSpeaking] = useState(false)
  const sentences = useRef(null)
  if (sentences.current?.text !== text) sentences.current = { text, list: splitSentences(text) }
  const list = sentences.current.list
  const shown = list.slice(0, Math.max(1, step)).join('').trim()
  const hasMore = step < list.length

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  function toggleSpeak() {
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const u = speak(text)
    if (!u) return
    setSpeaking(true)
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
  }

  return (
    <div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{shown}</div>
        {'speechSynthesis' in window && (
          <button
            type="button"
            onClick={toggleSpeak}
            title={speaking ? 'Остановить озвучку' : 'Прочитать вслух'}
            className={`shrink-0 rounded-md p-1 transition-colors ${speaking ? 'text-brand-400' : 'text-slate-500 hover:text-slate-200'}`}
          >
            <Icon name={speaking ? 'volumeX' : 'volume'} className="h-4 w-4" />
          </button>
        )}
      </div>
      {hasMore && (
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={() => onAdvance(step + 1)} className="btn-ghost btn-sm">
            Дальше →
          </button>
          <button type="button" onClick={() => onAdvance(list.length)} className="text-xs text-slate-500 transition-colors hover:text-slate-300">
            Показать всё
          </button>
        </div>
      )}
    </div>
  )
}

/** Карточка исправления: компактный diff + «Применить» / «Отменить» */
function FixCard({ msg, onApply, onRevert }) {
  const [open, setOpen] = useState(true)
  const rows = compactDiff(msg.diff, 1)
  const added = msg.diff.filter((d) => d.type === 'add').length
  const removed = msg.diff.filter((d) => d.type === 'del').length
  const applied = msg.status === 'applied'

  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-slate-700 bg-slate-950/80">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-400 transition-colors hover:bg-slate-900"
      >
        <span>{open ? '▾' : '▸'}</span>
        <span className="font-medium text-slate-300">Исправление</span>
        <span className="text-success">+{added}</span>
        <span className="text-danger">−{removed}</span>
        {applied && <span className="ml-auto text-success">✓ применено</span>}
      </button>
      {open && (
        <pre className="scrollbar-thin max-h-56 overflow-auto border-t border-slate-800 py-1 font-mono text-[12px] leading-5">
          {rows.map((r, k) =>
            r.type === 'gap' ? (
              <div key={k} className="px-2.5 text-slate-600">
                ⋯
              </div>
            ) : (
              <div
                key={k}
                className={`flex px-2.5 ${r.type === 'add' ? 'bg-success/15 text-success' : r.type === 'del' ? 'bg-danger/15 text-danger line-through decoration-danger/50' : 'text-slate-500'}`}
              >
                <span className="w-4 shrink-0 select-none">{r.type === 'add' ? '+' : r.type === 'del' ? '−' : ' '}</span>
                <span className="whitespace-pre">{r.text || ' '}</span>
              </div>
            ),
          )}
        </pre>
      )}
      <div className="flex gap-2 border-t border-slate-800 p-2">
        {applied ? (
          <button type="button" onClick={onRevert} className="btn-ghost btn-sm">
            ↶ Отменить
          </button>
        ) : (
          <button type="button" onClick={onApply} className="btn-primary btn-sm">
            ✓ Применить в редакторе
          </button>
        )}
      </div>
    </div>
  )
}
