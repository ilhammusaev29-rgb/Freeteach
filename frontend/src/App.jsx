import { useMemo } from 'react'
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { LANGUAGE_LIST } from './data/languages.js'
import Header from './components/Header.jsx'
import PageTransition from './components/PageTransition.jsx'
import { useAuth } from './lib/auth.jsx'
import Home from './pages/Home.jsx'
import Curriculum from './pages/Curriculum.jsx'
import Lesson from './pages/Lesson.jsx'
import Duel from './pages/Duel.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Profile from './pages/Profile.jsx'
import VerifyEmail from './pages/VerifyEmail.jsx'
import About from './pages/About.jsx'

/** Профиль только для вошедших — пока сессия проверяется, ничего не решаем, чтобы не мигать редиректом. */
function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  // стабильная ссылка на state: новый объект на каждый рендер заставлял <Navigate>
  // думать, что цель поменялась, и уходить в бесконечный повторный редирект
  const state = useMemo(() => ({ from: pathname }), [pathname])
  if (loading) return null
  if (!user) return <Navigate to="/login" replace state={state} />
  return children
}

function FooterCol({ title, links }) {
  return (
    <div>
      <div className="text-sm text-slate-500">{title}</div>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map(([to, label]) => (
          <li key={to}>
            <Link to={to} className="text-slate-300 transition-colors hover:text-slate-100">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function App() {
  const { pathname } = useLocation()
  // на странице урока все три панели занимают ширину — значки по бокам там не нужны
  const isLesson = /^\/learn\/[^/]+\/[^/]+/.test(pathname)

  return (
    <div className="relative flex min-h-full flex-col">
      <Header />
      <main className="relative z-10 flex flex-1 flex-col overflow-x-clip">
        <PageTransition>
          {(location) => (
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/learn/:lang" element={<Curriculum />} />
              <Route path="/learn/:lang/:lessonId" element={<Lesson />} />
              <Route path="/duel" element={<Duel />} />
              <Route path="/duel/:lang" element={<Duel />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route
                path="/profile"
                element={
                  <RequireAuth>
                    <Profile />
                  </RequireAuth>
                }
              />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </PageTransition>
      </main>
      {!isLesson && (
        <footer className="relative z-10 mt-24 border-t border-slate-800">
          <div className="container-page grid gap-10 py-14 sm:grid-cols-[2fr_1fr_1fr]">
            <div>
              <Link to="/" className="flex items-center gap-2">
                <img src="/favicon.svg" alt="" className="h-6 w-6" />
                <span className="font-semibold text-slate-100">FreeTeach</span>
              </Link>
              <p className="mt-3 max-w-xs text-sm text-slate-500">Бесплатное обучение программированию с нуля</p>
            </div>
            <FooterCol title="Курсы" links={LANGUAGE_LIST.map((l) => [`/learn/${l.slug}`, l.name])} />
            <FooterCol title="Проект" links={[['/duel', 'Дуэль с багом'], ['/about', 'О проекте'], ['/profile', 'Профиль']]} />
          </div>
        </footer>
      )}
    </div>
  )
}
