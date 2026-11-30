/** Озвучка текста по-русски через встроенный в браузер Web Speech API — без бэкенда и ключей. */
export function speak(text) {
  if (!text || !('speechSynthesis' in window)) return null
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ru-RU'
  u.rate = 1
  window.speechSynthesis.speak(u)
  return u
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
