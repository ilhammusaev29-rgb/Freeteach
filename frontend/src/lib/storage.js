// Прогресс и черновики кода хранятся в localStorage браузера (без БД на первом этапе)

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* приватный режим или переполнение — просто не сохраняем */
  }
}

const progressKey = (lang) => `freeteach:progress:${lang}`
// хеш стартового кода в ключе: если урок обновился, старый черновик не подставится
function hash(str = '') {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
const codeKey = (lang, id, starter) => `freeteach:code:${lang}:${id}:${hash(starter)}`

export function getCompleted(lang) {
  return new Set(read(progressKey(lang), []))
}

export function setCompleted(lang, lessonId, done) {
  const set = getCompleted(lang)
  if (done) set.add(lessonId)
  else set.delete(lessonId)
  write(progressKey(lang), [...set])
  return set
}

export function getSavedCode(lang, id, starter) {
  return read(codeKey(lang, id, starter), null)
}

export function saveCode(lang, id, starter, code) {
  write(codeKey(lang, id, starter), code)
}

export function clearSavedCode(lang, id, starter) {
  try {
    localStorage.removeItem(codeKey(lang, id, starter))
  } catch {
    /* ignore */
  }
}

// ───────── Стрик (дни подряд с активностью) ─────────
const ACTIVITY_KEY = 'freeteach:activity-days'
const dayKey = (d) => d.toISOString().slice(0, 10)

/** Отметить сегодняшний день как активный (запуск кода, пройденный урок, раунд дуэли) */
export function recordActivity() {
  const days = new Set(read(ACTIVITY_KEY, []))
  const today = dayKey(new Date())
  if (!days.has(today)) {
    days.add(today)
    write(ACTIVITY_KEY, [...days])
  }
}

/** Текущий стрик: сколько дней подряд была активность (включая сегодня, если уже отметились) */
export function getStreak() {
  const days = new Set(read(ACTIVITY_KEY, []))
  const cursor = new Date()
  const activeToday = days.has(dayKey(cursor))
  if (!activeToday) cursor.setDate(cursor.getDate() - 1) // сегодня ещё не начали — стрик пока не разорван
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return { streak, activeToday }
}

// ───────── Дуэль с ботом: личный рекорд по языку ─────────
const duelKey = (lang) => `freeteach:duel-best:${lang}`

export function getDuelBest(lang) {
  return Number(read(duelKey(lang), 0)) || 0
}

export function setDuelBest(lang, score) {
  if (score > getDuelBest(lang)) write(duelKey(lang), score)
}
