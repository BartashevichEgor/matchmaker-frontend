# Web i18n Implementation Plan

> **For agentic workers:** Implement the tasks in order and verify each task with the web tests.

**Goal:** Provide Russian and English web UI with a persistent language selector.

**Architecture:** Initialize i18next in the React client, keep translations in bundled dictionaries, and use locale-aware formatting. Keep server API contracts unchanged and translate client-facing errors in the browser.

**Tech Stack:** React, TypeScript, Vite, react-i18next, Vitest.

**Spec:** This document, following the RU/EN web localization request.

## Global Constraints

- Limit changes to frontend/web unless a server contract is necessary.
- Preserve API identifiers, user-generated content, and existing authentication behavior.
- Support Russian and English with Russian fallback for unsupported languages.
- Preserve existing UI behavior and accessibility.

## Review Focus

- Unsupported or unavailable browser storage falls back safely.
- Language changes update visible navigation and forms immediately.
- Validation and network errors remain understandable in both languages.
- User-provided content and API identifiers remain unchanged.
- Translation keys and interpolation remain consistent.

---

### Task 1: Initialize localization

**Files:** web/package.json, web/package-lock.json, web/src/shared/i18n/

**Interfaces:** Export the configured i18next instance and supported languages.

- [x] Install i18next and react-i18next.
- [x] Initialize bundled RU/EN resources with safe persisted language selection.
- [x] Test fallback and persistence.

### Task 2: Translate web UI

**Files:** web/src/pages/, web/src/layouts/, web/src/features/, web/src/entities/, web/src/shared/

**Interfaces:** Components use translation keys and language changes trigger rendering.

- [x] Extract interface strings and provide RU/EN translations.
- [x] Add language controls to public and authenticated layouts.
- [x] Localize client validation and service errors, and format dates using the selected language.

### Task 3: Verify

**Files:** web/src/**/*.test.tsx, web/src/shared/i18n/

- [x] Test switching, persistence, interpolation, and errors.
- [x] Run npm test and npm run build.
- [x] Inspect the diff and document any remaining limitations.

Recovery uses the previous language-specific strings and the existing API contract; no database migration is involved.
