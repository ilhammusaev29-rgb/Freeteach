/*
 * Шина событий маскота «Бит». Любой компонент может сказать ему,
 * куда прыгнуть и что сказать, не зная, как он устроен.
 *
 *   mascot.goTo(getAnchor, { mood, say })
 *     getAnchor() → { x, y } | null — точка на экране (viewport), где должны стоять ноги.
 *                   Вызывается каждый кадр, поэтому маскот «едет» вместе со скроллом.
 *   mascot.setMood('idle' | 'thinking' | 'alert' | 'happy')
 *   mascot.say(text, ms)
 *   mascot.setHome(getAnchor) — куда возвращаться, если цель исчезла с экрана
 */
const listeners = new Set()

const state = {
  getAnchor: null,
  home: null,
  mood: 'idle',
  speech: '',
  speechUntil: 0,
  version: 0, // растёт при каждой новой цели — маскот понимает, что пора прыгать
}

function emit() {
  for (const fn of listeners) fn(state)
}

export const mascot = {
  state,
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  goTo(getAnchor, { mood, say, ms } = {}) {
    state.getAnchor = getAnchor
    state.version++
    if (mood) state.mood = mood
    if (say) mascot.say(say, ms)
    emit()
  },
  setHome(getAnchor) {
    state.home = getAnchor
    if (!state.getAnchor) state.version++
    emit()
  },
  hop() {
    state.hops = (state.hops ?? 0) + 1
    emit()
  },
  setMood(mood) {
    state.mood = mood
    emit()
  },
  say(text, ms = 3500) {
    state.speech = text
    state.speechUntil = performance.now() + ms
    emit()
  },
  reset() {
    state.getAnchor = null
    state.mood = 'idle'
    state.speech = ''
    state.version++
    emit()
  },
}

/** Точка «стоять на верхнем крае элемента» */
export function onTopOf(el, align = 'left', inset = 28) {
  return () => {
    if (!el || !el.isConnected) return null
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) return null
    const x = align === 'right' ? r.right - inset : align === 'center' ? r.left + r.width / 2 : r.left + inset
    return { x, y: r.top }
  }
}
