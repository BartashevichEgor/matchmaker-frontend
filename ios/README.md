# Matchmaker iOS/KMP

Модуль iOS/KMP находится в разработке. В репозитории подготовлена структура
Kotlin Multiplatform с Compose Multiplatform; готовность полного пользовательского
сценария и интеграции с API этим документом не заявляется.

## Структура

- `iosApp/` — точка входа приложения для iOS и код SwiftUI, если он понадобится.
- `shared/` — общий Kotlin-код. `commonMain` содержит код для всех платформ;
  `iosMain` и `jvmMain` — код для соответствующих платформ.

## Запуск и тесты

Для запуска используйте конфигурации IDE. Доступные команды Gradle:

- Android: `./gradlew :androidApp:assembleDebug`
- Desktop с hot reload: `./gradlew :desktopApp:hotRun --auto`
- Desktop: `./gradlew :desktopApp:run`
- iOS: откройте каталог `iosApp/` в Xcode и запустите приложение оттуда.

Запуск тестов:

- Android: `./gradlew :shared:testAndroidHostTest`
- Desktop: `./gradlew :shared:jvmTest`
- iOS Simulator: `./gradlew :shared:iosSimulatorArm64Test`

## Контракт API

Общая документация проекта, OpenAPI и инструкции по запуску находятся в
[backend-репозитории](https://github.com/BartashevichEgor/matchmaker-backend/tree/main/docs).
Описание формата API доступно в [спецификации OpenAPI](https://github.com/BartashevichEgor/matchmaker-backend/blob/main/api/openapi.yaml).
