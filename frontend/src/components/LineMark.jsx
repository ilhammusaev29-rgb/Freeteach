/**
 * Подпись FreeTeach — пометка на полях, как красной ручкой учителя:
 * короткая черта и номер строки моноширинным шрифтом.
 * Используется только там, где помощник указывает на строку с ошибкой.
 */
export default function LineMark({ line, as: Tag = 'span', className = '', ...rest }) {
  return (
    <Tag
      className={`inline-flex items-center gap-1.5 font-mono text-xs text-danger ${className}`}
      {...rest}
    >
      <span className="h-3.5 w-[3px] rounded-full bg-danger" aria-hidden />
      стр. {line}
    </Tag>
  )
}
