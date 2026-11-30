import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getStreak } from '../lib/storage.js'
import Icon from './Icon.jsx'

const W = 1000
const H = 600

/** Рисует карточку прогресса на canvas — без бэкенда, прямо в браузере */
async function draw(canvas, { course, pct, done, total, color }) {
  const ctx = canvas.getContext('2d')
  canvas.width = W
  canvas.height = H

  try {
    await Promise.all([document.fonts.load('900 64px Unbounded'), document.fonts.load('700 28px "Golos Text"')])
  } catch {
    /* шрифт не загрузился — используем системный, не критично */
  }

  // фон
  ctx.fillStyle = '#020617'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 2
  ctx.strokeRect(1, 1, W - 2, H - 2)

  // декоративные точки-«код»
  ctx.fillStyle = '#1e293b'
  for (let i = 0; i < 40; i++) {
    ctx.fillRect(60 + (i % 10) * 90, 60 + Math.floor(i / 10) * 24, 36, 8)
  }

  // лого
  ctx.fillStyle = '#f1f5f9'
  ctx.font = '700 28px "Golos Text", sans-serif'
  ctx.fillText('FreeTeach', 60, 70)

  // заголовок курса
  ctx.font = '900 46px Unbounded, "Golos Text", sans-serif'
  wrapText(ctx, course, 60, 180, W - 400, 54)

  // кольцо прогресса
  const cx = W - 180
  const cy = 260
  const r = 110
  ctx.lineWidth = 20
  ctx.strokeStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pct) / 100)
  ctx.stroke()
  ctx.fillStyle = '#f1f5f9'
  ctx.font = '900 56px Unbounded, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`${pct}%`, cx, cy + 20)
  ctx.textAlign = 'left'

  // статы снизу
  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 24px "Golos Text", sans-serif'
  ctx.fillText(`${done} из ${total} уроков пройдено`, 60, 420)

  const { streak } = getStreak()
  if (streak > 0) {
    ctx.fillStyle = '#f5a524'
    ctx.font = '700 24px "Golos Text", sans-serif'
    ctx.fillText(`🔥 ${streak} дн. подряд`, 60, 460)
  }

  ctx.fillStyle = '#475569'
  ctx.font = '500 20px "Golos Text", sans-serif'
  ctx.fillText('freeteach — бесплатные курсы программирования с AI-помощником', 60, H - 50)
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ')
  let line = ''
  let dy = 0
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + dy)
      line = w
      dy += lineHeight
    } else {
      line = test
    }
  }
  ctx.fillText(line, x, y + dy)
}

/** Модалка «Поделиться прогрессом»: рисует карточку и даёт скачать/поделиться картинкой */
export default function ShareCard({ course, pct, done, total, color = '#2f7ff5', onClose }) {
  const canvasRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    let cancelled = false
    draw(canvasRef.current, { course, pct, done, total, color }).then(() => {
      if (!cancelled) setReady(true)
    })
    setCanShare(typeof navigator.share === 'function' && typeof navigator.canShare === 'function')
    return () => {
      cancelled = true
    }
  }, [course, pct, done, total, color])

  function toBlob() {
    return new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/png'))
  }

  async function download() {
    const blob = await toBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `freeteach-${course.replace(/\s+/g, '-').toLowerCase()}.png`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function share() {
    const blob = await toBlob()
    const file = new File([blob], 'freeteach-progress.png', { type: 'image/png' })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Мой прогресс на FreeTeach', text: `Прошёл ${pct}% курса «${course}» на FreeTeach!` })
      } catch {
        /* отменено пользователем — ничего страшного */
      }
    } else {
      download()
    }
  }

  // портал в body: анимация смены страниц (transform на .page) иначе уносит fixed-модалку вниз
  return createPortal(
    <div role="presentation" onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-slate-100">Поделиться прогрессом</h2>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-100" aria-label="Закрыть">
            <Icon name="x" />
          </button>
        </div>
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-800">
          <canvas ref={canvasRef} className="w-full" style={{ aspectRatio: `${W} / ${H}` }} />
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={share} disabled={!ready} className="btn-primary flex-1">
            <Icon name="share" /> {canShare ? 'Поделиться' : 'Скачать PNG'}
          </button>
          {canShare && (
            <button type="button" onClick={download} disabled={!ready} className="btn-ghost">
              <Icon name="download" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
