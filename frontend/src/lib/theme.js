import { useEffect, useState } from 'react'

// Тема: 'light' | 'dark'. Атрибут data-theme ставится ещё в index.html (без мигания при загрузке).
const KEY = 'freeteach:theme-v2'
const listeners = new Set()

export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* ignore */
  }
  for (const fn of listeners) fn(theme)
}

export function useTheme() {
  const [theme, set] = useState(getTheme)
  useEffect(() => {
    listeners.add(set)
    return () => listeners.delete(set)
  }, [])
  return [theme, () => setTheme(theme === 'dark' ? 'light' : 'dark')]
}
