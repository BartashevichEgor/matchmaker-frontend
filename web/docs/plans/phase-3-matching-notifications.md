# Web Phase 3 — Matching and notifications implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect web like/pass actions, match results and private in-app notifications to the backend developer↔project matching contract.

**Architecture:** `Find Projects` sends developer-context swipes; `Find Developers` sends project-owner-context swipes for the user’s single project. The UI never offers developer↔developer or project↔project matching.

**Tech Stack:** React, TypeScript, Vite, fetch, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-14-matchmaker-mvp.md`; backend contract: `backend/docs/plans/phase-3-matching-notifications.md`.

## Global Constraints

- Only `developer ↔ project` matching is valid.
- Repeated actions are idempotent; no undo/unmatch UI in MVP.
- `MatchRead` and `ChatAccessRead` fields are consumed exactly as documented.
- Notifications are in-app only and scoped to the current user.
- Blocked/closed/unpublished projects are not actionable.

## Review Focus

- Developer mode never sends project-owner swipe requests.
- Project mode never sends developer swipe requests without a project context.
- Mutual-like response does not duplicate cards or matches on retry.
- Notification badge/read state is private and idempotent.
- Unauthorized/409/422/429 responses render recoverable UI states.

---

### Task 1: Implement typed matching and notification clients

**Files:**
- Create: `frontend/web/src/shared/lib/api/matching-api.ts`
- Modify: `frontend/web/src/shared/lib/api/cards-api.ts` (recommendation endpoints)
- Test: `frontend/web/src/shared/lib/api/matching-api.test.ts`
- Test: `frontend/web/src/shared/lib/api/cards-api.test.ts`

**Interfaces:**
- Consumes: Backend Phase 3 swipe, MatchRead and notification DTOs.
- Produces: `swipeDeveloperToProject`, `swipeProjectToDeveloper`, `getMatches`, `getMatch`, `getNotifications`, `getUnreadCount`, `markNotificationRead`, `markAllNotificationsRead`.

- [x] Step 1: Add tests for both swipe directions and the documented MatchRead/notification routes.
- [x] Step 2: Implement APIs that require explicit actor context and target IDs.
- [x] Step 3: Render recoverable states for `409`, `403`, `422` and `429` responses.
- [x] Step 4: Implement notification list/unread/read API methods.
- [x] Step 5: Run focused tests and commit `feat: add web matching APIs` as part of the Phase 3 commit.

### Task 2: Connect like/pass controls to actor mode

**Files:**
- Modify: `frontend/web/src/pages/catalog/CatalogPage.tsx`
- Modify: `frontend/web/src/shared/lib/api/cards-api.ts`
- Test: `frontend/web/src/pages/catalog/CatalogPage.api.test.tsx`

**Interfaces:**
- Consumes: Web Phase 2 mode state and Task 1 APIs.
- Produces: developer→project and project-owner→developer actions only.

- [x] Step 1: Add tests proving developer mode calls `/projects/{id}/my-swipe`.
- [x] Step 2: Add tests proving project mode calls `/projects/{id}/candidates/{user_id}/swipe`.
- [x] Step 3: Disable like/pass controls when project context is missing or the project is not open and published.
- [x] Step 4: Show a mutual-match result once, refresh from page zero and use recommendation endpoints to exclude swiped cards.
- [x] Step 5: Ensure retries do not duplicate visible cards or local match state.
- [x] Step 6: Run UI tests and include actions in the Phase 3 commit.

### Task 3: Add matches and notification screens

**Files:**
- Create: `frontend/web/src/pages/matches/MatchesPage.tsx`
- Create: `frontend/web/src/pages/notifications/NotificationsPage.tsx`
- Modify: `frontend/web/src/app/router.tsx`
- Test: `frontend/web/src/app/router.test.tsx`
- Test: `frontend/web/src/pages/matches/MatchesPage.test.tsx`
- Test: `frontend/web/src/pages/notifications/NotificationsPage.test.tsx`
- Test: `frontend/web/src/layouts/AppLayout/AppLayout.test.tsx`

**Interfaces:**
- Consumes: Task 1 MatchRead/notification clients.
- Produces: `/matches` and `/notifications` routes with summaries, unread count and independent read actions.

- [x] Step 1: Add route coverage for matches and notifications, plus empty states.
- [x] Step 2: Render project/candidate summaries from MatchRead without private fields.
- [x] Step 3: Render the unread badge and mark-read/read-all actions.
- [x] Step 4: Link API-authorized matches to chat routes; tokens stay out of URLs.
- [x] Step 5: Run router/UI tests and include screens in the Phase 3 commit.

### Task 4: Verify and hand off

**Files:**
- Modify: `frontend/web/README.md`
- Test: `frontend/web/src/app/router.test.tsx`
- Test: `frontend/web/src/pages/profile-and-catalog-pages.test.tsx`

**Interfaces:**
- Consumes: Tasks 1–3 and Backend Phase 3 test output.
- Produces: web matching acceptance result for Web Phase 4 chat integration.

- [x] Step 1: Run the full web suite and TypeScript production build; exercise accessible labels and controls in Testing Library.
- [x] Step 2: Run backend SQLite matching/notification contract tests for the two-user match flow (22 passed; 4 PostgreSQL concurrency checks skipped).
- [x] Step 3: Verify the web only renders developer→project and project-owner→developer actions.
- [x] Step 4: Document endpoint/client mapping; backend contract tests matched, so no mismatch report was needed.
- [x] Step 5: Commit the Phase 3 web implementation and handoff.

## Exit Criteria

- Both matching directions use correct actor context.
- Invalid match types cannot be initiated from web.
- Matches and notifications use real backend state.

## Handoff

Web Phase 4 consumes `/matches/{id}/chat-access` and the match route; backend receives test evidence for actor direction and notification privacy.

## Rollback

Disable matching controls behind a UI feature flag while retaining read-only match/notification routes; never invent local matches.
