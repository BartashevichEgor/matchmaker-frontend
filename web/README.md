# Matchmaker Web

Фронтенд MVP Matchmaker на React + TypeScript + Vite.

## Запуск

Требуется Node.js 20 или новее.

```bash
npm ci
npm run dev
```

## Сборка и тесты

```bash
npm run build
npm run test
npm run test:watch
npm run coverage
```

## Что уже есть

- Vite-проект с React Router, Vitest и React Testing Library.
- Публичные страницы `/`, `/login`, `/register`.
- Двухпанельные страницы входа и регистрации: презентационная панель слева и форма справа в пропорции 50/50 на desktop; на mobile остаётся только форма.
- Защищённые маршруты-заглушки `/feed`, `/projects`, `/profile`, `/matches`, `/chat/:matchId`.
- Публичный `404`.
- Регистрация, подтверждение e-mail, JWT-вход и восстановление сессии через FastAPI.
- Inline-валидация форм: красная обводка и небольшая подпись под ошибочным полем; неверные credentials показываются безопасным общим сообщением.
- Защищённый layout с collapsible sidebar на desktop, нижней мобильной навигацией и выходом на `/login`.

## Подключение к backend

1. Запустите backend из соседнего репозитория по его README.
2. Скопируйте `.env.example` в `.env`, если нужно переопределить адреса.
3. Запустите `npm run dev`. Vite работает на `http://127.0.0.1:5173` и проксирует `/api` и `/chat` на backend (`8000`) и chat-service (`3000`).

После регистрации backend сохраняет письмо с шестизначным кодом в `core-api/.local/outbox/` при локальном режиме `MAIL_MODE=outbox`. Подтвердите код на странице `/verify-email`, затем выполните вход. В браузере сохраняются только JWT-токены; пароль в `localStorage` не записывается.

## Ручная проверка

- Проверены публичная страница, регистрация, вход, защищённая лента и выход с переходом на `/login`.
- Проверены desktop и узкие mobile viewport: sidebar раскрывается по hover, mobile bottom navigation открывает боковое меню, горизонтального overflow у страницы нет.
- Для форм и элементов навигации добавлены видимые `focus-visible` состояния.

## Docker

Образ собирается из корня репозитория командой `docker build -t matchmaker-web .`. В нём Node.js собирает статические файлы, а непривилегированный Nginx обслуживает SPA и проксирует `/api`, `/chat`, `/health`, `/docs` и `/mailpit/` в Compose-сеть. Проверка связки доступна по адресу `/health-check.html`; она запрашивает `/api/health`.

Для запуска всей системы используйте Compose и `.env.example` из backend-репозитория. Репозитории должны лежать рядом. Снаружи публикуется только `http://localhost:8080`; браузер вызывает API и чат через тот же origin. Подробности и проверка портов — в [backend deployment guide](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/deployment.md).
