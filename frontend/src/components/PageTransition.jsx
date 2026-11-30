import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

const OUT_MS = 160 // длительность исчезновения старой страницы

const lessonId = (path) => {
  const m = path.match(/^\/learn\/([^/]+)\/(\d+)/)
  return m ? { lang: m[1], id: Number(m[2]) } : null
}

/** Тип анимации: уроки одного курса листаются вбок, всё остальное — мягкое затухание */
function kindOf(from, to) {
  const a = lessonId(from)
  const b = lessonId(to)
  if (a && b && a.lang === b.lang && a.id !== b.id) return b.id > a.id ? 'next' : 'prev'
  return 'fade'
}

/**
 * Плавная смена страниц: старая страница уходит, новая появляется.
 * children — функция (location) => <Routes location={location}>…</Routes>
 */
export default function PageTransition({ children }) {
  const location = useLocation()
  const [shown, setShown] = useState(location)
  const [stage, setStage] = useState('in') // 'in' | 'out'
  const [kind, setKind] = useState('fade')
  const timer = useRef(0)
  const reduced = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (location.key === shown.key) return
    // переход внутри страницы по якорю (#courses) — без анимации
    if (location.pathname === shown.pathname) {
      setShown(location)
      return
    }
    clearTimeout(timer.current)
    if (reduced.current) {
      setShown(location)
      window.scrollTo(0, 0)
      return
    }
    setKind(kindOf(shown.pathname, location.pathname))
    setStage('out')
    timer.current = setTimeout(() => {
      setShown(location)
      setStage('in')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }, OUT_MS)
    return () => clearTimeout(timer.current)
  }, [location, shown])

  // якорь в адресе (#courses) — прокрутить к нему после появления страницы
  useEffect(() => {
    if (stage !== 'in' || !shown.hash) return
    const el = document.getElementById(shown.hash.slice(1))
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth' }))
  }, [shown, stage])

  return (
    <div key={shown.key} className={`page page-${kind}-${stage} flex flex-1 flex-col`}>
      {children(shown)}
    </div>
  )
}
