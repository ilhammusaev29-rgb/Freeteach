/* Стилизованные значки языков (собственная отрисовка, SVG) */

export function PythonIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="py-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5aa0e6" />
          <stop offset="1" stopColor="#2f6aa8" />
        </linearGradient>
        <linearGradient id="py-yellow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe873" />
          <stop offset="1" stopColor="#f5c400" />
        </linearGradient>
      </defs>
      {/* верхняя «змейка» */}
      <path
        d="M31.6 4c-11 0-10.3 4.8-10.3 4.8v5.4h10.5v1.6H17.1S10 15 10 26.1c0 11.1 6.2 10.7 6.2 10.7h3.7v-5.2s-.2-6.2 6.1-6.2h10.4s5.9.1 5.9-5.7V10.1S43.2 4 31.6 4zm-5.8 3.4a1.9 1.9 0 110 3.8 1.9 1.9 0 010-3.8z"
        fill="url(#py-blue)"
      />
      {/* нижняя «змейка» */}
      <path
        d="M32.4 60c11 0 10.3-4.8 10.3-4.8v-5.4H32.2v-1.6h14.7S54 49 54 37.9c0-11.1-6.2-10.7-6.2-10.7h-3.7v5.2s.2 6.2-6.1 6.2H27.6s-5.9-.1-5.9 5.7v9.6S20.8 60 32.4 60zm5.8-3.4a1.9 1.9 0 110-3.8 1.9 1.9 0 010 3.8z"
        fill="url(#py-yellow)"
      />
    </svg>
  )
}

export function JavaIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {/* пар */}
      <g fill="none" stroke="#f0743e" strokeWidth="3.2" strokeLinecap="round">
        <path d="M27 6c-4 4 4 7 0 12s3 7 0 10" />
        <path d="M36 9c-3 3 3 5 0 9s2 5 0 7" />
      </g>
      {/* чашка */}
      <path d="M14 32h30v4c0 8.8-6.7 16-15 16S14 44.8 14 36v-4z" fill="#5382a1" />
      <path d="M44 35h3.5a6 6 0 010 12H42" fill="none" stroke="#5382a1" strokeWidth="3.5" />
      <path d="M10 55.5c6 2.7 32 2.7 38 0" fill="none" stroke="#f0743e" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function CppIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="cpp-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6aa5e8" />
          <stop offset="1" stopColor="#004482" />
        </linearGradient>
      </defs>
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29L32 3z" fill="url(#cpp-g)" />
      <path d="M32 9.5l19.5 11.3v22.4L32 54.5 12.5 43.2V20.8L32 9.5z" fill="none" stroke="#ffffff22" strokeWidth="1.5" />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="800"
        fontSize="17"
        fill="#fff"
      >
        C++
      </text>
    </svg>
  )
}

const MAP = { python: PythonIcon, java: JavaIcon, cpp: CppIcon }

export default function LangIcon({ slug, className }) {
  const Icon = MAP[slug]
  return Icon ? <Icon className={className} /> : null
}
