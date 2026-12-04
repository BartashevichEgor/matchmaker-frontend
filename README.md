# Matchmaker Frontend

React-клиент учебного проекта **Matchmaker** — сервиса поиска людей для команды, идеи, проекта или хакатона.

Backend и общая документация проекта находятся в отдельном
[репозитории backend](https://github.com/BartashevichEgor/matchmaker-backend).
Начните с его [оглавления документации](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/README.md)
и [руководства запуска](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/deployment.md).

## Стек

React 18, TypeScript, Vite, React Router, Zod, Vitest и React Testing Library. Адаптивная верстка реализована средствами CSS/Flexbox.

## Готовые пользовательские экраны

- вход;
- регистрация;
- подтверждение e-mail;
- ошибки e-mail, пароля, имени пользователя и сети;
- защищённые заготовки ленты, проектов, профиля, совпадений и чата.

Прототип: [Figma — Project Matchmaker](https://www.figma.com/design/PQ2HmEr99bpWbDCxgcnMbe/Project-Matchmaker?node-id=0-1).

## Подключение API

Контракт backend: [OpenAPI](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/api/openapi.yaml) и [справочник API](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/core-api/docs/api.md). Swagger доступен через локальный Docker стенд на `http://127.0.0.1:8080/docs` или при отдельном запуске API на `http://127.0.0.1:8000/docs`.

## Единый запуск backend + web

Клонируйте оба репозитория рядом, затем из корня backend-репозитория:

```powershell
Copy-Item deploy/.env.example .env
# Задайте локальные значения паролей и JWT_SECRET в .env.
docker compose --env-file .env up --build -d --wait
```

Web доступен на `http://127.0.0.1:8080`; REST и WebSocket проходят через тот же origin.
Полная инструкция, требования и устранение проблем — в backend
[docs/deployment.md](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/deployment.md).

## Локальный запуск Web

```powershell
# in the repository root
.\start.ps1
```

The script creates `web/.env` from `.env.example` on the first launch and
starts Vite on `http://127.0.0.1:5173`.  It uses Node.js 20+ from the normal
system installation; in this Codex workspace it can also use the bundled
runtime when dependencies are already installed.

Manual launch remains available:

```bash
cd web
copy .env.example .env
npm install
npm run dev
```

При отдельном запуске Vite по умолчанию использует `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`; Docker Compose проксирует `/api` и `/chat` через `localhost:8080`.

Подробности запуска и проверки находятся в [web/README.md](web/README.md).
