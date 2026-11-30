import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { verifyEmail } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import Icon from '../components/Icon.jsx'

/** Страница по ссылке из письма: /verify-email?token=... */
export default function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const { setUser } = useAuth()
  const [status, setStatus] = useState(token ? 'loading' : 'missing')
  const [error, setError] = useState('')
  const ran = useRef(false)

  useEffect(() => {
    if (!token || ran.current) return
    ran.current = true
    verifyEmail(token)
      .then((user) => {
        setUser(user)
        setStatus('done')
      })
      .catch((e) => {
        setError(e.message)
        setStatus('error')
      })
  }, [token, setUser])

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center px-4 py-20 text-center">
      {status === 'loading' && <p className="text-slate-400">Подтверждаем почту…</p>}

      {status === 'done' && (
        <>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
            <Icon name="check" className="h-7 w-7" strokeWidth={3} />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-slate-100">Email подтверждён</h1>
          <Link to="/profile" className="btn-primary mt-5 btn-sm">
            В профиль
          </Link>
        </>
      )}

      {(status === 'error' || status === 'missing') && (
        <>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-danger">
            <Icon name="x" className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-slate-100">Не удалось подтвердить</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            {status === 'missing' ? 'В ссылке нет токена подтверждения.' : error}
          </p>
          <Link to="/profile" className="btn-ghost mt-5 btn-sm">
            В профиль
          </Link>
        </>
      )}
    </div>
  )
}
