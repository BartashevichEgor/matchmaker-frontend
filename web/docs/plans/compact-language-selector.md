# Compact language selector Implementation Plan

**Goal:** Show the current RU/EN language in a compact, responsive control.

**Architecture:** Reuse the existing i18next state. Place the control on the colored authentication panel on desktop, at the lower right on mobile, and in the application header after login.

**Tech Stack:** React, TypeScript, CSS, Vitest.

**Spec:** User request in the current conversation.

## Global Constraints

- Preserve the existing language preference and authentication form state.
- Use cream text and border on the red panel, with contrasting colors on light surfaces.
- Preserve existing user changes.

## Review Focus

- Keyboard operation and accessible name.
- Desktop and mobile placement.
- Persisted language and immediate translation.

### Task 1: Update the selector and layouts

**Files:** src/shared/i18n/LanguageSelector.tsx, src/layouts/AuthPageLayout/AuthPageLayout.tsx, src/styles/global.css

**Interfaces:** LanguageSelector switches between the two supported languages using setLanguage.

- [x] Replace the select with a labeled RU/EN button.
- [x] Position it on the authentication panel and mobile lower right.
- [x] Verify language switching in tests and run the build.

Recovery consists of reverting the focused selector and layout changes. Database contents are handled separately.
