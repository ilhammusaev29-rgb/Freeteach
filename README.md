# FreeTeach

Бесплатная интерактивная платформа для изучения программирования. Выберите **Python**, **Java** или **C++**, пройдите 15 уроков (основы → ООП → библиотеки): смотрите видео, пишите код в онлайн-компиляторе и получайте помощь от AI-чатбота, который находит ошибку и подсвечивает проблемную строку.

## Архитектура

```
Браузер (React + Monaco)  ──►  FastAPI  ──►  Judge0  (запуск кода в sandbox)
                                        ├──►  Gemini API / Ollama  (анализ ошибок)
                                        └──►  SQLite  (аккаунты и заметки)
```

Фронтенд общается только с бэкендом — API-ключи не попадают в браузер, на бэкенде стоит rate-limiting.

Аккаунт **опционален**: курсы, компилятор и AI работают без регистрации (прогресс хранится в
`localStorage` браузера). Вход нужен только для заметок и кода, сохранённых в профиле —
они живут на бэкенде в SQLite и доступны с любого устройства.

## Быстрый старт

### 1. Бэкенд

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # Linux/macOS: cp .env.example .env
# впишите GEMINI_API_KEY в .env (бесплатно: https://aistudio.google.com/apikey)
uvicorn main:app --reload
```

API: http://localhost:8000 · документация: http://localhost:8000/docs

### 2. Фронтенд

```bash
cd frontend
npm install
npm run dev
```

Откройте http://localhost:5173. В dev-режиме Vite проксирует `/api/*` → `localhost:8000`.

## API

| Метод | Путь | Тело | Ответ |
|---|---|---|---|
| POST | `/run` | `{language, code, stdin}` | `{stdout, stderr, compile_output, status, time, memory}` |
| POST | `/chat` | `{language, code, error, message, history}` | `{line, explanation, provider}` |
| POST | `/auth/register` | `{email, password, display_name}` | пользователь + сессионная httpOnly-кука |
| POST | `/auth/login` | `{email, password}` | пользователь + кука |
| POST | `/auth/logout` | — | `{ok}` |
| GET | `/auth/me` | — | текущий пользователь (401, если не вошли) |
| GET/POST | `/notes` | `{title, content, code?, language?}` | список / созданная заметка |
| PUT/DELETE | `/notes/{id}` | как выше | заметка только её автора |
| GET | `/health` | — | статус и активный LLM-провайдер |

`language` — `python` · `java` · `cpp`. Эндпойнты `/auth/*` и `/notes/*` требуют сессионную куку
(`credentials: 'include'` на фронте) — подробнее в [`backend/.env.example`](backend/.env.example).

## Настройка

Все переменные — в [`backend/.env.example`](backend/.env.example).

- **Judge0.** По умолчанию — публичный `https://ce.judge0.com` (бесплатно, с лимитами). Для продакшена: свой инстанс ([judge0/judge0](https://github.com/judge0/judge0)) или RapidAPI (`JUDGE0_KEY` + `JUDGE0_HOST`).
- **LLM.** `LLM_PROVIDER=auto` берёт Gemini, если задан `GEMINI_API_KEY`, иначе Ollama. Для Ollama: `ollama pull qwen2.5-coder:7b`.
- **Промпт** — [`backend/prompts/error_helper.txt`](backend/prompts/error_helper.txt). Код передаётся модели с номерами строк, ответ — строго JSON `{"line", "explanation"}`.

## Уроки

Уроки лежат в `frontend/src/data/{python,java,cpp}-lessons.json`:

```json
{ "id": 1, "block": "Основы", "title": "...", "description": "...", "task": "...",
  "youtubeId": "", "starterCode": "..." }
```

`youtubeId` — ID видео из ссылки `youtube.com/watch?v=<ID>`. Пока поле пустое, на странице урока показывается кнопка поиска видео по теме.

Прогресс и черновики кода сохраняются в `localStorage` браузера.

## Деплой

- **Фронтенд → Vercel.** Root directory: `frontend`. `vercel.json` проксирует `/api/*` на бэкенд
  (`https://freeteach-api.onrender.com`) — так сессионная кука остаётся на домене фронта и не
  блокируется браузерами как сторонняя. `VITE_API_URL` задавать не нужно; если адрес бэкенда другой —
  поправьте его в `frontend/vercel.json`. SPA-роутинг настроен там же.
- **Бэкенд → Render** (`render.yaml` в корне) **или Railway** (`backend/Procfile`). Задайте `GEMINI_API_KEY`,
  `FRONTEND_URL=https://<ваш-фронт>.vercel.app` и `DATABASE_URL` — постоянный Postgres (например, бесплатный
  на [neon.tech](https://neon.tech); строка `postgres://…` подходит как есть). Без `DATABASE_URL` используется
  SQLite, а диск бесплатного Render временный — аккаунты и заметки пропадут при перезапуске.
  `JWT_SECRET`, `COOKIE_SECURE` и `TRUST_PROXY` `render.yaml` выставляет сам.
- **Почта (подтверждение email) — Brevo.** Бесплатный Render блокирует исходящий SMTP (порты 25/465/587),
  поэтому письма уходят через HTTP API [Brevo](https://www.brevo.com) (бесплатно, 300 писем/день): в Render задайте
  `BREVO_API_KEY` (Brevo → SMTP & API → API keys) и `MAIL_FROM_EMAIL` — адрес, подтверждённый в Brevo → Senders
  (если не задан, берётся `SMTP_USER`). На хостингах с открытым SMTP можно вместо этого задать `SMTP_*`
  (например, Gmail с паролем приложения). Без почты сайт работает, а кнопка «отправить письмо» честно сообщает об этом.

## Структура

```
freeteach/
├── frontend/
│   ├── src/
│   │   ├── components/  Header, LanguageCard, CodeEditor, ChatPanel, VideoPlayer, LessonNav
│   │   ├── pages/       Home, Curriculum, Lesson, About
│   │   ├── data/        уроки (JSON) + languages.js
│   │   ├── lib/         api.js, storage.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── tailwind.config.js
├── backend/
│   ├── main.py, config.py
│   ├── routers/    compiler.py, chat.py
│   ├── services/   judge0.py, llm.py, rate_limit.py
│   ├── prompts/    error_helper.txt
│   └── requirements.txt
└── render.yaml
```
