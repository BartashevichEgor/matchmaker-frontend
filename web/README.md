# Matchmaker Web

Фронтенд MVP Matchmaker на React + TypeScript + Vite.

## Запуск

Требуется Node.js 20 или новее.

```bash
npm install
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
- Регистрация с выбором начального режима (`developer` или `project`), подтверждение e-mail кодом или ссылкой, JWT-вход и восстановление сессии через FastAPI.
- Inline-валидация форм: красная обводка и небольшая подпись под ошибочным полем; неверные credentials показываются безопасным общим сообщением.
- Защищённый layout с collapsible sidebar на desktop, нижней мобильной навигацией и выходом на `/login`.

## Подключение к backend

1. Запустите API из репозитория backend на `http://127.0.0.1:8000`.
2. Скопируйте `.env.example` в `.env`. При необходимости укажите в `VITE_API_BASE_URL` адрес доступного API с суффиксом `/api/v1`.
3. Запустите `npm run dev`. Vite работает на `http://127.0.0.1:5173`, этот адрес уже разрешён CORS-настройкой backend.

В локальном режиме `MAIL_MODE=outbox` backend сохраняет письмо с кодом и ссылкой в `backend/core-api/.local/outbox/`; при SMTP режиме используйте Mailpit inbox `http://localhost:8025`. На странице `/verify-email` можно ввести шестизначный код или запросить письмо ещё раз. Ссылка из письма подтверждается автоматически.

Веб-вход использует `/auth/web/login`, `/auth/web/refresh` и `/auth/web/logout`: access JWT хранится только в памяти вкладки, refresh JWT — только в HttpOnly cookie. CSRF токен хранится отдельно в `localStorage` и передаётся заголовком `X-CSRF-Token`; refresh токен никогда не доступен JavaScript.

## Ручная проверка

- Проверены публичная страница, регистрация, вход, защищённая лента и выход с переходом на `/login`.
- Проверены desktop и узкие mobile viewport: sidebar раскрывается по hover, mobile bottom navigation открывает боковое меню, горизонтального overflow у страницы нет.
- Для форм и элементов навигации добавлены видимые `focus-visible` состояния.
