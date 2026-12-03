const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

// credentials: 'include' — нужно, чтобы браузер отправлял/принимал сессионную
// httpOnly-куку аккаунта даже когда фронтенд и бэкенд на разных портах/доменах.
async function request(method, path, body) {
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(
      import.meta.env.DEV
        ? 'Сервер недоступен. Запущен ли бэкенд (uvicorn main:app)?'
        : 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
    )
  }
  const data = await res.json().catch(() => ({}))
  // Бесплатный хостинг бэкенда засыпает без запросов и просыпается ~30–60 с —
  // в это время прокси отвечает 502/503/504 без JSON-тела
  if ([502, 503, 504].includes(res.status) && !data.detail) {
    throw new Error('Сервер просыпается после простоя. Повторите через полминуты.')
  }
  if (!res.ok) {
    throw new Error(data.detail || `Ошибка сервера (${res.status})`)
  }
  return data
}

/** Будит бэкенд заранее, пока пользователь читает страницу (ошибки не важны) */
export function warmUp() {
  fetch(`${BASE}/health`).catch(() => {})
}

const get = (path) => request('GET', path)
const post = (path, body) => request('POST', path, body ?? {})
const put = (path, body) => request('PUT', path, body ?? {})
const del = (path) => request('DELETE', path)

/** Запуск кода: { stdout, stderr, compile_output, status, time, memory } */
export function runCode({ language, code, stdin }) {
  return post('/run', { language, code, stdin })
}

/** Вопрос AI: { line, explanation, fixed_code, provider }. fix=true — попросить исправленный код */
export function askAI({ language, code, error, message, history, fix = false }) {
  return post('/chat', { language, code, error, message, history, fix })
}

// ───────── Аккаунт ─────────
export const register = ({ email, password, displayName }) =>
  post('/auth/register', { email, password, display_name: displayName })
export const login = ({ email, password }) => post('/auth/login', { email, password })
export const logout = () => post('/auth/logout')
export const fetchMe = () => get('/auth/me')
export const verifyEmail = (token) => post('/auth/verify-email', { token })
export const resendVerification = () => post('/auth/resend-verification')

// ───────── Заметки (текст + опционально код из урока) ─────────
export const listNotes = () => get('/notes')
export const createNote = (note) => post('/notes', note)
export const updateNote = (id, note) => put(`/notes/${id}`, note)
export const deleteNote = (id) => del(`/notes/${id}`)
