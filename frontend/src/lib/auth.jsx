import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as api from './api.js'

const AuthContext = createContext(null)

/**
 * Аккаунт — опциональная надстройка: без входа сайт работает как раньше
 * (прогресс в localStorage). Вход нужен только для заметок и кода в профиле.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email, password) => {
    const u = await api.login({ email, password })
    setUser(u)
    return u
  }, [])

  const register = useCallback(async (email, password, displayName) => {
    const u = await api.register({ email, password, displayName })
    setUser(u)
    return u
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth() должен вызываться внутри <AuthProvider>')
  return ctx
}
