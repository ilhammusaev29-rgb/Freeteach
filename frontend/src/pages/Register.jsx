import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import AuthPhoto from '../components/AuthPhoto.jsx'

const inputCls = 'input'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Пароль должен быть не короче 8 символов')
      return
    }
    setLoading(true)
    try {
      await register(email, password, displayName)
      navigate('/profile', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-2">
     <div className="mx-auto w-full max-w-sm">
      <h1 className="t-h2">Регистрация</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">
        Нужна только для заметок и кода в профиле — курсы, компилятор и AI доступны без аккаунта.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <input
          type="text"
          autoComplete="nickname"
          placeholder="Имя (необязательно)"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={100}
          className={inputCls}
        />
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputCls}
        />
        <input
          type="password"
          required
          autoComplete="new-password"
          placeholder="Пароль (минимум 8 символов)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
        />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
        </button>
      </form>

      <p className="mt-5 text-sm text-slate-400">
        Уже есть аккаунт?{' '}
        <Link to="/login" className="font-medium text-slate-100 underline decoration-slate-600 underline-offset-4 hover:decoration-slate-100">
          Войти
        </Link>
      </p>
     </div>
      <AuthPhoto />
    </div>
  )
}
