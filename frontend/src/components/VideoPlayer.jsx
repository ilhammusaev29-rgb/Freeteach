import Icon from './Icon.jsx'

/**
 * Встроенное YouTube-видео. Если у урока ещё нет youtubeId,
 * показываем заглушку со ссылкой на поиск по теме.
 */
export default function VideoPlayer({ youtubeId, title, searchQuery, videoTitle, videoChannel }) {
  if (!youtubeId) {
    const q = encodeURIComponent(searchQuery || title)
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-900 p-4 text-center">
        <Icon name="video" className="h-8 w-8 text-slate-500" />
        <p className="text-sm text-slate-400">Видео к этому уроку пока не добавлено</p>
        <a
          href={`https://www.youtube.com/results?search_query=${q}`}
          target="_blank"
          rel="noreferrer"
          className="btn-danger px-3 py-1.5 text-sm"
        >
          Найти видео на YouTube
        </a>
      </div>
    )
  }

  return (
    <figure className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="aspect-video w-full bg-black">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0`}
          title={videoTitle || title}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      {(videoTitle || videoChannel) && (
        <figcaption className="flex items-center gap-2 px-3 py-2 text-xs">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-slate-300" title={videoTitle}>
              {videoTitle}
            </span>
            {videoChannel && <span className="block truncate text-slate-500">{videoChannel}</span>}
          </span>
          <a
            href={`https://www.youtube.com/watch?v=${youtubeId}`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost btn-sm shrink-0"
          >
            YouTube <Icon name="external" className="h-3.5 w-3.5" />
          </a>
        </figcaption>
      )}
    </figure>
  )
}
