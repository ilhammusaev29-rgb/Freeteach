/**
 * Построчный diff (LCS). Возвращает список операций:
 *   { type: 'same' | 'add' | 'del', text, oldLine?, newLine? }
 */
export function diffLines(oldText, newText) {
  const a = oldText.replace(/\n$/, '').split('\n')
  const b = newText.replace(/\n$/, '').split('\n')
  const n = a.length
  const m = b.length
  // таблица длин LCS (коды уроков небольшие — O(n*m) достаточно)
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: 'same', text: a[i], oldLine: i + 1, newLine: j + 1 })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: a[i], oldLine: i + 1 })
      i++
    } else {
      ops.push({ type: 'add', text: b[j], newLine: j + 1 })
      j++
    }
  }
  while (i < n) ops.push({ type: 'del', text: a[i], oldLine: ++i })
  while (j < m) ops.push({ type: 'add', text: b[j], newLine: ++j })
  return ops
}

/** Номера изменённых/добавленных строк в новом тексте */
export function changedNewLines(ops) {
  return ops.filter((o) => o.type === 'add').map((o) => o.newLine)
}

/** Сжимает diff: оставляет изменения и по `context` строк вокруг них */
export function compactDiff(ops, context = 1) {
  const keep = new Set()
  ops.forEach((o, idx) => {
    if (o.type !== 'same') for (let k = idx - context; k <= idx + context; k++) keep.add(k)
  })
  const out = []
  let skipped = false
  ops.forEach((o, idx) => {
    if (keep.has(idx)) {
      out.push(o)
      skipped = false
    } else if (!skipped) {
      out.push({ type: 'gap' })
      skipped = true
    }
  })
  return out
}
