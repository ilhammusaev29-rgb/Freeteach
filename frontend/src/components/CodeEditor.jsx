import { forwardRef, useImperativeHandle, useRef } from 'react'
import Editor from '@monaco-editor/react'
import { useTheme } from '../lib/theme.js'

/**
 * Monaco-редактор. Через ref наружу отдаются:
 *   highlightLine(line)  — подсветить строку с ошибкой и прокрутить к ней
 *   clearHighlight()     — убрать подсветку
 *   applyCode(code, changedLines) — заменить код (с поддержкой Ctrl+Z) и подсветить изменённые строки
 *   undo()               — отменить последнее изменение
 *   getLineAnchor(line)  — экранная точка в конце строки (для маскота) или null, если строка не видна
 */
const CodeEditor = forwardRef(function CodeEditor({ language, value, onChange, onRun }, ref) {
  const [theme] = useTheme()
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const errorDecoRef = useRef([])
  const fixDecoRef = useRef([])
  const fixTimerRef = useRef(0)

  // держим актуальный onRun, не пересоздавая команду
  const onRunRef = useRef(onRun)
  onRunRef.current = onRun

  useImperativeHandle(ref, () => ({
    highlightLine(line) {
      const editor = editorRef.current
      const monaco = monacoRef.current
      if (!editor || !monaco || !line) return
      const lineCount = editor.getModel()?.getLineCount() ?? 0
      if (line < 1 || line > lineCount) return
      errorDecoRef.current = editor.deltaDecorations(errorDecoRef.current, [
        {
          range: new monaco.Range(line, 1, line, 1),
          options: {
            isWholeLine: true,
            className: 'error-line',
            glyphMarginClassName: 'error-glyph',
            overviewRuler: { color: '#e5484d', position: monaco.editor.OverviewRulerLane.Full },
          },
        },
      ])
      editor.revealLineInCenterIfOutsideViewport(line)
      editor.setPosition({ lineNumber: line, column: 1 })
    },

    clearHighlight() {
      const editor = editorRef.current
      if (editor) errorDecoRef.current = editor.deltaDecorations(errorDecoRef.current, [])
    },

    applyCode(code, changedLines = []) {
      const editor = editorRef.current
      const monaco = monacoRef.current
      const model = editor?.getModel()
      if (!model) return
      errorDecoRef.current = editor.deltaDecorations(errorDecoRef.current, [])
      editor.pushUndoStop()
      editor.executeEdits('ai-fix', [{ range: model.getFullModelRange(), text: code, forceMoveMarkers: true }])
      editor.pushUndoStop()
      // зелёная подсветка изменённых строк на несколько секунд
      fixDecoRef.current = editor.deltaDecorations(
        fixDecoRef.current,
        changedLines.map((ln) => ({
          range: new monaco.Range(ln, 1, ln, 1),
          options: {
            isWholeLine: true,
            className: 'fixed-line',
            glyphMarginClassName: 'fixed-glyph',
            overviewRuler: { color: '#4cc38a', position: monaco.editor.OverviewRulerLane.Full },
          },
        })),
      )
      if (changedLines[0]) editor.revealLineInCenterIfOutsideViewport(changedLines[0])
      clearTimeout(fixTimerRef.current)
      fixTimerRef.current = setTimeout(() => {
        fixDecoRef.current = editor.deltaDecorations(fixDecoRef.current, [])
      }, 4000)
    },

    undo() {
      const editor = editorRef.current
      if (!editor) return
      editor.trigger('ai-fix', 'undo', null)
      fixDecoRef.current = editor.deltaDecorations(fixDecoRef.current, [])
    },

    getLineAnchor(line) {
      const editor = editorRef.current
      const model = editor?.getModel()
      if (!model || line < 1 || line > model.getLineCount()) return null
      const dom = editor.getDomNode()?.getBoundingClientRect()
      const p = editor.getScrolledVisiblePosition({ lineNumber: line, column: model.getLineMaxColumn(line) })
      if (!dom || !p) return null
      if (p.top < 0 || p.top + p.height > dom.height) return null
      const x = Math.min(dom.left + p.left + 46, dom.right - 50)
      return { x, y: dom.top + p.top + p.height }
    },
  }))

  // темы редактора в цветах сайта
  function defineThemes(monaco) {
    monaco.editor.defineTheme('ft-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '2c56c0' },
        { token: 'string', foreground: '9a5b1e' },
        { token: 'comment', foreground: '8f8577' },
        { token: 'number', foreground: '16874a' },
      ],
      colors: {
        'editor.background': '#fdfbf7',
        'editor.lineHighlightBackground': '#f4efe6',
        'editorLineNumber.foreground': '#b9b0a2',
        'editorLineNumber.activeForeground': '#1f1b16',
        'editor.selectionBackground': '#2f5fd033',
        'editorCursor.foreground': '#2f5fd0',
      },
    })
    monaco.editor.defineTheme('ft-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '8aa8f0' },
        { token: 'string', foreground: 'e0b27a' },
        { token: 'comment', foreground: '6b7287' },
        { token: 'number', foreground: '7fd0a6' },
      ],
      colors: {
        'editor.background': '#12151c',
        'editor.lineHighlightBackground': '#171b23',
        'editorLineNumber.foreground': '#454c5c',
        'editorLineNumber.activeForeground': '#eceef3',
        'editor.selectionBackground': '#3a6ae040',
        'editorCursor.foreground': '#8aa8f0',
      },
    })
  }

  function handleMount(editor, monaco) {
    editorRef.current = editor
    monacoRef.current = monaco
    // Ctrl/Cmd + Enter — запуск кода
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRunRef.current?.())
  }

  return (
    <Editor
      height="100%"
      theme={theme === 'dark' ? 'ft-dark' : 'ft-light'}
      beforeMount={defineThemes}
      language={language}
      value={value}
      onChange={(v) => onChange(v ?? '')}
      onMount={handleMount}
      loading={<div className="p-4 text-sm text-slate-500">Загрузка редактора…</div>}
      options={{
        fontSize: 14,
        fontFamily: '"JetBrains Mono", Consolas, monospace',
        minimap: { enabled: false },
        glyphMargin: true,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 4,
        padding: { top: 12 },
      }}
    />
  )
})

export default CodeEditor
