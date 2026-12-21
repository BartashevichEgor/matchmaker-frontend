# Matchmaker — клиентские приложения

[![Web checks](https://github.com/BartashevichEgor/matchmaker-frontend/actions/workflows/web.yml/badge.svg)](https://github.com/BartashevichEgor/matchmaker-frontend/actions/workflows/web.yml)

Клиент Matchmaker — SPA на React, TypeScript и Vite. Общая документация,
backend API и полный Docker-стенд находятся в
[репозитории backend](https://github.com/BartashevichEgor/matchmaker-backend).
Весь стенд можно запустить одной командой по его
[README](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/README.md).

## Запуск для разработки

Нужен Node.js 20 или новее. Для разработки на Vite запустите API и чат локально
по [руководству развёртывания](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/deployment.md),
затем из корня frontend-репозитория:

```powershell
Set-Location web
npm ci
npm run dev
```

Vite откроется на `http://127.0.0.1:5173` и проксирует API на `127.0.0.1:8000`,
а чат на `127.0.0.1:3000`. Адреса можно изменить через `web/.env`; доступные
переменные описаны в [`web/README.md`](web/README.md). Для запуска всей системы
одним Compose, включая Web, используйте инструкцию backend.

## Проверка и сборка

Из каталога `web/`:

```powershell
npm test
npm run build
```

Docker-образ и сквозной запуск клиента с backend описаны в backend
[руководстве развёртывания](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/deployment.md).

## Документация проекта

- [Оглавление](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/docs/README.md)
- [Контракт API](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/api/openapi.yaml)
- [Правила разработки](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/CONTRIBUTING.md)

## Мобильное приложение

Android и iOS используют общий интерфейс из `ios/shared`. Откройте `ios` в
Android Studio и запустите `androidApp`. Для эмулятора пробросьте порты API и
чата: `adb reverse tcp:8000 tcp:8000` и `adb reverse tcp:3000 tcp:3000`.
Подробности сборки и запуска находятся в [ios/README.md](ios/README.md).
Локальные сервисы: [запуск и восстановление подключения](ios/docs/local-start.md).
Для записи: [сценарий демонстрации и тесты](ios/docs/video-checklist.md).

Прототип: [Figma — Project Matchmaker](https://www.figma.com/design/PQ2HmEr99bpWbDCxgcnMbe/Project-Matchmaker?node-id=0-1).
