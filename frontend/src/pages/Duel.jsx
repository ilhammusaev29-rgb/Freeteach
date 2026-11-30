import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LANGUAGE_LIST, getLanguage } from '../data/languages.js'
import { getDuelBest, recordActivity, setDuelBest } from '../lib/storage.js'
import duelData from '../data/duel.json'
import LangIcon from '../components/LangIcon.jsx'
import Icon from '../components/Icon.jsx'

const ROUND_SECONDS = 20

/** Случайный индекс, отличный от предыдущего (чтобы не повторять раунд подряд) */
function pickNext(len, avoid) {
  if (len <= 1) return 0
  let i = Math.floor(Math.random() * len)
  while (i === avoid) i = Math.floor(Math.random() * len)
  return i
}

export default function Duel() {
  const { lang: slug } = useParams()

  if (!slug) {
    return (
      <div className="container-page pb-8 pt-20">
        <div>
          <span className="text-sm text-slate-500">Мини-игра</span>
          <h1 className="t-h1 mt-3">Дуэль с багом</h1>
          <p className="t-lead mt-4 max-w-xl">
            Бот пишет код с нарочной ошибкой. Найдите неправильную строку быстрее таймера — и прокачайте глаз на баги, с которыми
            реально встречаются разработчики.
          </p>
        </div>
        <div className="mt-12 grid overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 sm:grid-cols-3 sm:divide-x sm:divide-slate-800 max-sm:divide-y max-sm:divide-slate-800">
          {LANGUAGE_LIST.map((l) => (
            <Link
              key={l.slug}
              to={`/duel/${l.slug}`}
              className="group flex flex-col items-start gap-3 p-8 transition-colors duration-150 hover:bg-surface-2"
            >
              <LangIcon slug={l.slug} className="h-10 w-10" />
              <span className="t-h3 mt-8">{l.name}</span>
              <span className="text-sm text-slate-400 transition-colors group-hover:text-slate-100">Играть →</span>
            </Link>
          ))}
        </div>
      </div>
    )
  }

  const lang = getLanguage(slug)
  if (!lang) return <Link to="/duel">Выберите язык</Link>
  return <DuelGame key={slug} lang={lang} />
}

function DuelGame({ lang }) {
  const rounds = duelData[lang.slug] ?? []
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * rounds.length))
  const [guess, setGuess] = useState(null) // номер строки, по которой кликнули
  const [revealed, setRevealed] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [remaining, setRemaining] = useState(ROUND_SECONDS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [best, setBest] = useState(() => getDuelBest(lang.slug))
  const tickRef = useRef(null)

  const round = rounds[idx]
  const lines = round?.code.split('\n') ?? []

  const startTimer = useCallback(() => {
    clearInterval(tickRef.current)
    setRemaining(ROUND_SECONDS)
    const startedAt = Date.now()
    tickRef.current = setInterval(() => {
      const left = ROUND_SECONDS - (Date.now() - startedAt) / 1000
      if (left <= 0) {
        clearInterval(tickRef.current)
        setRemaining(0)
        setRevealed(true)
        setTimedOut(true)
        setCombo(0)
      } else {
        setRemaining(left)
      }
    }, 100)
  }, [])

  useEffect(() => {
    startTimer()
    return () => clearInterval(tickRef.current)
  }, [idx, startTimer])

  function onGuess(line) {
    if (revealed) return
    clearInterval(tickRef.current)
    setGuess(line)
    setRevealed(true)
    const correct = line === round.buggyLine
    if (correct) {
      recordActivity()
      setScore((s) => {
        const next = s + 1
        setDuelBest(lang.slug, next)
        setBest((b) => Math.max(b, next))
        return next
      })
      setCombo((c) => c + 1)
    } else {
      setCombo(0)
    }
  }

  function next() {
    setGuess(null)
    setRevealed(false)
    setTimedOut(false)
    setIdx((i) => pickNext(rounds.length, i))
  }

  function restart() {
    setScore(0)
    setCombo(0)
    next()
  }

  const pct = Math.max(0, (remaining / ROUND_SECONDS) * 100)
  const urgent = remaining < 6

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-8 pt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/duel" className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-slate-100">
          ← Сменить язык
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5 text-slate-300">
            <LangIcon slug={lang.slug} className="h-5 w-5" /> {lang.name}
          </span>
          <span className="flex items-center gap-1 font-bold text-slate-100">
            <Icon name="trophy" className="h-4 w-4 text-[#f5a524]" /> {score}
          </span>
          {combo > 1 && (
            <span className="flex items-center gap-1 font-bold text-[#f5a524]">
              <Icon name="flame" className="h-4 w-4" /> ×{combo}
            </span>
          )}
          <span className="text-slate-500">рекорд {best}</span>
        </div>
      </div>

      <h1 className="t-h2 mt-6">Где здесь баг?</h1>
      <p className="mt-1 text-sm text-slate-400">Кликните на строку, в которой ошибка, до того как закончится время.</p>

      {/* таймер */}
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${urgent ? 'bg-danger' : 'bg-accent'}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* код */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        {lines.map((text, i) => {
          const n = i + 1
          const isBug = n === round.buggyLine
          const isGuess = n === guess
          let cls = 'text-slate-200 hover:bg-surface-2'
          if (revealed) {
            if (isBug) cls = 'bg-success/20 text-slate-100'
            else if (isGuess) cls = 'bg-danger/20 text-slate-100'
            else cls = 'text-slate-500'
          }
          return (
            <button
              key={i}
              type="button"
              disabled={revealed}
              onClick={() => onGuess(n)}
              className={`flex w-full gap-3 px-3 py-1 text-left font-mono text-sm transition-colors disabled:cursor-default ${cls}`}
            >
              <span className="w-5 shrink-0 select-none text-right text-slate-600">{n}</span>
              <span className="whitespace-pre">{text || ' '}</span>
              {revealed && isBug && <Icon name="check" className="ml-auto h-4 w-4 shrink-0 text-success" />}
              {revealed && isGuess && !isBug && <Icon name="x" className="ml-auto h-4 w-4 shrink-0 text-danger" />}
            </button>
          )
        })}
      </div>

      {revealed && (
        <div className="fade-in mt-4 rounded-xl border border-slate-800 bg-muted p-4">
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            {timedOut ? (
              <span className="text-danger">Время вышло</span>
            ) : guess === round.buggyLine ? (
              <span className="text-success">Верно!</span>
            ) : (
              <span className="text-danger">Не совсем</span>
            )}
            <span className="text-slate-500">· строка {round.buggyLine}</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{round.explain}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={next} className="btn-primary btn-sm">
              Следующий раунд →
            </button>
            <button type="button" onClick={restart} className="btn-ghost btn-sm">
              Начать заново
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
