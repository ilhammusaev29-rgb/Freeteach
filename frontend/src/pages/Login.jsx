import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import AuthPhoto from '../components/AuthPhoto.jsx'

const inputCls = 'input'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate(location.state?.from ?? '/profile', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-2">
     <div className="mx-auto w-full max-w-sm">
      <h1 className="t-h2">Войти</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">
        Нужно только для заметок и кода в профиле — курсы, компилятор и AI доступны без входа.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-3">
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
          autoComplete="current-password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
        />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'Входим…' : 'Войти'}
        </button>
      </form>

      <p className="mt-5 text-sm text-slate-400">
        Нет аккаунта?{' '}
        <Link to="/register" className="font-medium text-slate-100 underline decoration-slate-600 underline-offset-4 hover:decoration-slate-100">
          Зарегистрироваться
        </Link>
      </p>
     </div>
      <AuthPhoto />
    </div>
  )
}
