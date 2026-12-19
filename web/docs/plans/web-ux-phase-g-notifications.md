# Web UX Phase G2 — Notifications Copy Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep the phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove redundant read-status text and make the unread action clear while keeping Notifications available and functional.

**Architecture:** Keep the existing page, route, unread badge/count, notification links, and mark-read API. Change only the read-state presentation and action copy confirmed in current source.

**Tech Stack:** React 18, TypeScript, React Router, Vitest, Testing Library.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md).

## Global Constraints

- Work in `web/` only. Do not remove or redesign the Notifications tab/page.
- Preserve notification API calls, unread count/style, and chat/project destinations.
- Keep the existing chat authorization and route behavior.

## Review Focus

- Mark-read remains usable by mouse and keyboard.
- Read notifications do not show redundant “Прочитано” status copy.
- New-match “Открыть чат” still opens the existing match chat route.
- Marking one/all notifications read still updates unread state/count.
- Loading, retry, expired-session redirect, and project-join notification behavior remain unchanged.

---

### Task G2: Clarify notification read state and action copy

**Files:**

- Modify: `web/src/pages/notifications/NotificationsPage.tsx`
- Test: `web/src/pages/notifications/NotificationsPage.test.tsx`

**Interfaces:** Keep `getNotifications`, `getUnreadCount`, `markNotificationRead`, `markAllNotificationsRead`, and existing route destinations unchanged.

- [x] Update test `marks one notification read without a redundant status label`; assert action label “Отметить прочитанным”, successful mark-read API call, updated count/state, and absence of read-status “Прочитано”.
- [x] Extend test `opens chat from a new-match notification`; assert the existing `/chat/:matchId` destination is preserved.
- [x] Run `npm test -- src/pages/notifications/NotificationsPage.test.tsx` from `frontend/web/`; any confirmed display gap must fail before implementation.
- [x] Remove only the read-status span and rename the unread action to “Отметить прочитанным”; retain unread styling/count, mark-one/mark-all actions, all links, loading/errors, and API behavior. If already satisfied, record no code change.
- [x] Rerun the same test and `npm run build` from `frontend/web/`.
- [x] From `frontend/`, stage only the listed files and commit as `fix(web): clarify notification read actions`.

**Acceptance:** Notifications remains available and works as before; read state has no redundant text label, and the unread action has a clear verb label.

**Rollback:** Revert only this copy change if read actions, counts, or destination links regress.
