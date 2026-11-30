import { useEffect, useRef } from 'react'
import { CppIcon, JavaIcon, PythonIcon } from './LangIcon.jsx'

/*
 * Декоративные значки языков по бокам страницы.
 * Плавают (CSS-анимация) и слегка смещаются за курсором (параллакс).
 * На узких экранах скрыты, чтобы не мешать контенту.
 */
const ITEMS = [
  // левая колонка
  { Icon: PythonIcon, side: 'left', top: '14%', offset: '4%', size: 112, depth: 28, delay: 0, rotate: -12 },
  { Icon: CppIcon, side: 'left', top: '46%', offset: '9%', size: 72, depth: 16, delay: 1.5, rotate: 10 },
  { Icon: JavaIcon, side: 'left', top: '74%', offset: '3%', size: 92, depth: 22, delay: 3, rotate: -6 },
  // правая колонка
  { Icon: JavaIcon, side: 'right', top: '12%', offset: '6%', size: 100, depth: 24, delay: 0.8, rotate: 8 },
  { Icon: PythonIcon, side: 'right', top: '44%', offset: '2.5%', size: 76, depth: 14, delay: 2.2, rotate: 14 },
  { Icon: CppIcon, side: 'right', top: '70%', offset: '7%', size: 116, depth: 30, delay: 1.1, rotate: -10 },
]

export default function FloatingIcons() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    function onMove(e) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5
        const y = e.clientY / window.innerHeight - 0.5
        el.style.setProperty('--mx', x.toFixed(3))
        el.style.setProperty('--my', y.toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div ref={ref} className="pointer-events-none fixed inset-0 -z-0 hidden overflow-hidden lg:block" aria-hidden>
      {ITEMS.map(({ Icon, side, top, offset, size, depth, delay, rotate }, i) => (
        <div
          key={i}
          className="absolute"
          style={{
            top,
            [side]: offset,
            width: size,
            height: size,
            transform: `translate(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth}px))`,
            transition: 'transform 0.4s ease-out',
          }}
        >
          <div
            className="float-icon h-full w-full"
            style={{ animationDelay: `${delay}s`, '--rot': `${rotate}deg` }}
          >
            <Icon className="h-full w-full opacity-[0.14]" />
          </div>
        </div>
      ))}
    </div>
  )
}
