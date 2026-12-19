# Web Frontend UX Remediation Plan

> **Execution:** Follow the linked phase plan task-by-task. Use the approved Writing Plans checklist and review gates; keep each phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the web workflows and responsive screens into line with the confirmed Figma patterns and the user's product decisions, while keeping backend and iOS contracts unchanged.

**Architecture:** Work only in the standalone `frontend/web/` client. Reuse its React Router pages, API clients, card components, inline SVG icons, profile-photo cropper, and design tokens. Reconcile captured Figma observations and current-web evidence in Phase 0 before implementation phases begin; subsequent phases each deliver one independently reviewable change set.

**Tech Stack:** React 18, TypeScript, React Router, Vite, Vitest, Testing Library, existing `global.css` tokens and current icon implementation.

**Spec:** User requirements from the 2026-12-05 conversation and the [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md).

## Global Constraints

- Do not edit `backend/` or `frontend/ios/`; preserve API request/response formats and existing authorization.
- Completed profile and project creation publish immediately; do not introduce a draft creation path. Project availability remains a separate owner-controlled state.
- Registration uses the two existing intents (`developer` / `project`) with neither preselected; require an explicit choice before enabling registration, matching the captured no-choice/selected states and existing backend contract.
- Keep catalog discovery card-first and one card at a time. Do not add username or general text search to the catalog.
- Let users search and add custom skills in profile/project forms and relevant catalog filters. Normalize skill matching consistently across case and surrounding/repeated whitespace.
- Preserve code-only email confirmation and generic, non-enumerating password-reset responses for syntactically valid addresses. Keep email, confirmation/reset codes, and verification tokens out of URLs.
- Keep the Notifications tab/page, unread state/count, and mark-read action/API behavior. The user explicitly deferred removing the tab. Remove only the redundant read-status “Прочитано” label; retain an actionable mark-read control with a clear verb label.
- Do not implement mass mailing. Leave `/sessions` and the accepted 404 behavior unchanged.
- Use the current icon source and existing patterns. Do not add a new icon dependency unless the inventory shows the existing source cannot satisfy the design.
- Resolve the observed Figma Black Bean color mismatch against actual screen frames before changing tokens: palette sheet `#310E10`, applied style/frame `#320F11`. Keep Vanilla `#F4E3B2` and Cream `#EBD79D` distinct until comparison selects their roles.

## Review Focus

- Profile creation with missing optional fields, invalid required fields, image replacement/removal, and long education/course sections must retain clear validation and must not hide fields behind sticky actions.
- A new custom skill with mixed case or extra whitespace must be found by a normalized filter without creating duplicate skill relations.
- A saved project/person must remain distinguishable from a like, openable from Favorites, and removable without changing match state.
- A mutual match must open the authorized conversation; message alignment must use the authenticated user ID, not display names or untrusted message content.
- Password-reset success must give a code-entry next step while keeping the server response generic for unknown addresses; pin both behaviors in the auth/reset tests.

## Execution Rules

- For each confirmed implementation gap, add or update the named test first, run it and confirm the new assertion fails for that behavior, implement the smallest change, rerun the targeted test, then run `npm run build` from `frontend/web/`. If Phase 0 confirms existing code already meets a planned item, mark it satisfied and omit duplicate implementation.
- Each phase is a separate commit containing only that phase's listed web files. Do not stage `frontend/web/.playwright-cli/` or other unrelated workspace data.
- Phase 0 is a documentation and visual audit only. Do not start implementation while its acceptance criteria remain unmet; if a Figma frame cannot be opened, record it as unverified with the reason and revise the scope before code work.

## Phase 0 — Document captured design evidence and web gaps

### Task 0: Reconcile Figma evidence with current web routes

**Interfaces:** Consume the three-page Figma frame inventory and existing web source; produce a reconciled inventory, before screenshots where available, and a findings report that maps each confirmed change to one implementation phase.

**Files:**

- Review: `docs/reports/web-ux-figma-audit/figma-frame-inventory.md`
- Update: `docs/reports/web-ux-figma-audit/figma-frame-inventory.md`
- Create/update: `docs/reports/web-ux-figma-audit/screenshots/` and `docs/reports/web-ux-figma-audit/acceptance-report.md`
- Review only: current web source files listed in the linked Phase A–G subplans

**Current status:** Use only the Figma observations already captured in the inventory. Page 1 has a 60-name ledger and Page 2 has 10 reviewed sections; Page 3 has at least 243 surfaced labels, but its exact count and full visual review are incomplete. The user asked not to continue opening Figma frames, so do not reopen Figma or claim full coverage. Mark remaining states unverified and keep changes limited to observed evidence and explicit product decisions. Phase 0's local browser baseline covers public routes only; protected workflows require test accounts and belong to Phase H.

- [x] Reconcile the frame-family rows and observations already in the inventory. For every recorded family, keep its surfaced names, viewport/state coverage where known, node URL/evidence, matching web route when known, scope (`implement`, `regression`, `deferred`, `excluded`), and owning phase. Mark sibling frames without direct evidence unverified. Do not try to infer an exact Page 3 count from the current lower bound.
- [x] Mark all frames not visually opened as `unverified`; do not open more Figma frames. Do not make implementation decisions from unverified or blank frames.
- [x] Compare the recorded in-scope observations with the current web source and all locally accessible public routes at 1440×1024, 768×1024, and 390×844. Record only observable differences with the exact route and component. Mark protected routes as requiring authenticated Phase H data rather than inventing a session.
- [x] Resolve the legacy/new registration variants using the current product contract. Use the newer two-intent flow, require an explicit choice, and keep code-only verification despite Figma's link-confirmation copy.
- [x] Record membership CTA behavior: the user wants matched cards to keep “Открыть чат” and remove the confusing “Принять участие” label. Preserve the backend join endpoint and authorization; report if removing this web CTA leaves no user-facing way to join a project.
- [x] Save current-web baseline screenshots for all locally accessible public routes, at 1440×1024, 768×1024, and 390×844, without credentials, email codes, or other secrets. Capture through Playwright into `output/playwright/`, then copy the review set into `docs/reports/web-ux-figma-audit/screenshots/`. Do not capture or reopen Figma.
- [x] Run a link/path check for every referenced plan, source file, and screenshot; remove duplicate or stale findings from the inventory.
- [x] Commit the completed audit files only after the acceptance criteria pass; leave all source code unchanged.

**Acceptance:** Every existing frame-family row has explicit evidence/scope and a route/phase mapping where known; remaining Page 3 siblings stay marked unverified; every implementation phase maps to captured evidence or an explicit product decision; already-satisfied items are removed from implementation scope; all accessible public routes have local baseline screenshots at the three target viewports, and protected routes are explicitly deferred to Phase H.

**Recovery:** This phase is read-only except the inventory, comparison notes, and local screenshots. Do not alter or reopen Figma. If source or browser evidence is unavailable, record that limitation and defer the dependent visual decision rather than infer it.

## Phase A — Design tokens and icons

**Execution plan:** [web-ux-phase-a-icons-and-tokens.md](./web-ux-phase-a-icons-and-tokens.md)

**Depends on:** Phase 0. This phase covers only the currently present navigation and utility icons. The Chats icon and navigation item are added in Phase F with the inbox route.

**Deliverable:** Accessible, consistent icons and only evidence-backed semantic token corrections; Notifications and Favorites remain in navigation.

## Phase B — Profile setup and photo flow

**Execution plan:** [web-ux-phases-bc-profile-project.md](./web-ux-phases-bc-profile-project.md), Task B1.

**Depends on:** Phase 0.

**Deliverable:** A comprehensible profile creation flow with reachable fields and the existing secure crop/upload/replace/delete contract.

## Phase C — Owner profile and project card

**Execution plan:** [web-ux-phases-bc-profile-project.md](./web-ux-phases-bc-profile-project.md), Task C1.

**Depends on:** Phase 0. Phase C may be implemented independently of Phase B once its profile data contract is confirmed.

**Deliverable:** Consistent personal/project owner structure, clear route back to the profile, and separate card visibility/recruitment controls.

## Phase D — Catalog filters and Favorites

**Execution plan:** [web-ux-phases-de-discovery-matches.md](./web-ux-phases-de-discovery-matches.md), Task D1.

**Depends on:** Phase 0.

**Deliverable:** User-friendly role/skill/work-format filters, case/whitespace-insensitive skill matching, one-card discovery, and actionable Favorites without username search.

## Phase E — Match cards and feedback

**Execution plan:** [web-ux-phases-de-discovery-matches.md](./web-ux-phases-de-discovery-matches.md), Task E1.

**Depends on:** Phase 0; can follow Phase D because both touch the catalog page and shared card styles.

**Deliverable:** Clear mutual-match context and outcome copy, distinct navigation actions, and a primary authorized chat action without changing backend join/match behavior.

## Phase F — Chat inbox and conversation

**Execution plan:** [web-ux-phase-f-chat.md](./web-ux-phase-f-chat.md)

**Depends on:** Phase A's shared icon styling; reuse existing chat API and authorization.

**Deliverable:** Authenticated `/chats` inbox, Chats navigation/icon, left/right message alignment, and actionable connection/delivery states.

## Phase G — Auth entry and notifications

**Execution plans:** [G1 — authentication](./web-ux-phase-g-auth.md) and [G2 — notification copy](./web-ux-phase-g-notifications.md).

**Depends on:** Phase 0.

**Deliverable:** Auth-aware `/`, clear code-entry path after reset request, generic account-existence response, and Notifications retained with the read action still working and redundant status copy removed.

## Phase H — Cross-phase acceptance

**Files:**

- Create/update: `docs/reports/web-ux-figma-audit/acceptance-report.md`
- Create: `docs/reports/web-ux-figma-audit/screenshots/`
- Verify: Phases A–G and the local Docker workflow

- [x] Run `npm test` and `npm run build` from `frontend/web/`; record exact results and environment.
- [x] Prepare disposable local data with two accounts: one owner with an active published project and one developer with a published profile; verify email only through local Mailpit. Keep credentials out of the report/screenshots.
- [x] Inspect the Mailpit confirmation email and verify it presents the six-digit code without a confirmation link. If backend output still conflicts, document a separate backend handoff; do not change backend files from this web plan.
- [x] Manually verify desktop/tablet/mobile at 1440×1024, 768×1024, and 390×844 against the captured inventory and local Phase 0 baselines; do not open Figma. Save post-change screenshots for each in-scope route/state exercised below.
- [x] Exercise registration/verification; profile setup/photo/edit and role-picker guidance; profile ↔ project; project activate/deactivate; custom-skill filtering; Favorites open/remove; mutual like → match → authorized chat; inbox → conversation with both message directions; password reset → code entry; anonymous/authenticated `/`; and Notifications access/new-match chat navigation/mark-read with no redundant read-status text.
- [x] Check accessible icon names, keyboard focus/navigation, sticky-field reachability, and horizontal overflow at each applicable viewport.
- [x] Specifically check the mobile bottom navigation at 390×844: Phase B baseline showed Favorites wrapping to a second row; fix if still present and verify all navigation items stay on one intentional, usable layout. Phase C browser QA also found the fixed bar can cover SkillPicker results and project lifecycle buttons, intercepting clicks; verify and fix overlays/reachability on profile and project forms/details.
- [x] Record pass/fail/not-run, blockers, frame references, screenshot paths, and any unverified Figma states. Keep credentials and tokens out of screenshots and logs.
- [x] Review the final diff; leave the existing untracked `web/.playwright-cli/` data unstaged.
- [x] Commit only the acceptance report/screenshots after all acceptance checks pass.

**Acceptance:** All listed flows pass or have a concrete blocker documented; no unverified Figma state is represented as visually confirmed.

**Execution note:** All listed local workflows passed. Repeated route reloads briefly hit the isolated API's session-refresh rate limit; the visible retry action restored the session after the limit expired. The report explicitly records that a complete per-route screenshot at every viewport and unseen Figma siblings remain outside the evidence coverage.

**Recovery:** Revert only the phase that introduced a regression. No backend migration, database reset, or deployment is part of this plan.
## Explicitly out of scope

- Removing or redesigning the Notifications tab/page.
- Mass mailing.
- Backend or iOS implementation, API/schema changes, and deployment.
- Username/general text search in the catalog.
- Changing 404 or session-management behavior.
