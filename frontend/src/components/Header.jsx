import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LANGUAGE_LIST } from '../data/languages.js'
import { useTheme } from '../lib/theme.js'
import { useAuth } from '../lib/auth.jsx'
import { getStreak } from '../lib/storage.js'
import LangIcon from './LangIcon.jsx'
import Icon from './Icon.jsx'

/** Аккаунт — опциональная надстройка: «Войти» для гостя, аватар + выход для вошедших. */
function AccountMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <Link to="/login" className="btn-primary btn-sm shrink-0 px-3.5">
        Войти
      </Link>
    )
  }

  const initial = (user.display_name || user.email).trim().charAt(0).toUpperCase()
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Link
        to="/profile"
        title={user.display_name || user.email}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-surface-2 text-sm font-medium text-slate-100 transition-colors hover:border-slate-500"
      >
        {initial}
      </Link>
      <button
        type="button"
        onClick={async () => {
          await logout()
          navigate('/')
        }}
        title="Выйти"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-surface-2 hover:text-slate-100"
      >
        <Icon name="external" className="h-4 w-4" />
      </button>
    </div>
  )
}

/** Одна кнопка: солнце и луна наложены друг на друга и перетекают одно в другое */
export function ThemeToggle() {
  const [theme, toggle] = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg text-slate-400 transition-colors hover:bg-surface-2 hover:text-slate-100"
    >
      <Icon
        name="sun"
        className={`absolute h-4 w-4 transition-[transform,opacity] duration-200 ease-out-soft ${
          dark ? '-translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      />
      <Icon
        name="moon"
        className={`absolute h-4 w-4 transition-[transform,opacity] duration-200 ease-out-soft ${
          dark ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      />
    </button>
  )
}

/** Бейдж стрика — сколько дней подряд ученик решал задачи. Скрыт, пока стрика нет. */
function StreakBadge() {
  const location = useLocation()
  const [info, setInfo] = useState(() => getStreak())

  useEffect(() => {
    setInfo(getStreak())
  }, [location.pathname])

  if (info.streak < 1) return null

  return (
    <span
      title={info.activeToday ? `Стрик ${info.streak} дн. — сегодня уже позанимались` : `Стрик ${info.streak} дн. — позанимайтесь сегодня, чтобы не прерывать`}
      className={`flex h-8 items-center gap-1.5 px-2 font-mono text-sm tabular-nums transition-colors ${
        info.activeToday ? 'text-slate-100' : 'text-slate-500'
      }`}
    >
      <Icon name="flame" className="h-4 w-4" />
      {info.streak}
    </span>
  )
}

export default function Header() {
  const location = useLocation()
  const current = location.pathname.match(/^\/learn\/([^/]+)/)?.[1] ?? ''

  const navCls = ({ isActive }) =>
    `py-1 text-sm font-medium transition-colors ${isActive ? 'text-slate-100' : 'text-slate-400 hover:text-slate-100'}`

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-8 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="text-[17px] font-semibold text-slate-100">FreeTeach</span>
        </Link>

        <nav className="hidden items-center gap-5 sm:flex">
          <NavLink to="/" end className={navCls}>
            Курсы
          </NavLink>
          <NavLink to="/duel" className={navCls}>
            Дуэль
          </NavLink>
          <NavLink to="/about" className={navCls}>
            О проекте
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <StreakBadge />
          <div className="flex items-center gap-1">
            {LANGUAGE_LIST.map((l) => {
              const active = current === l.slug
              return (
                <Link
                  key={l.slug}
                  to={`/learn/${l.slug}`}
                  title={`Курс ${l.name}`}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-8 items-center gap-2 rounded-lg px-2.5 text-sm transition-colors ${
                    active ? 'bg-surface-2 text-slate-100 shadow-[inset_0_0_0_1px_rgb(var(--c-line2))]' : 'text-slate-400 hover:bg-surface-2 hover:text-slate-100'
                  }`}
                >
                  <LangIcon slug={l.slug} className="h-4 w-4" />
                  <span className="hidden md:inline">{l.name}</span>
                </Link>
              )
            })}
          </div>
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
