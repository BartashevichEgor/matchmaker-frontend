# Web UX Phases D–E — Discovery and Matches Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep the phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make catalog filters, Favorites, and match states understandable and actionable without changing matching or favorites contracts.

**Architecture:** Reuse current discovery, skill, favorite, match, and card-detail APIs. Keep catalog progression one card at a time and represent response and mutual-match states separately.

**Tech Stack:** React 18, TypeScript, React Router, Vitest, Testing Library, current API clients and card components.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md).

## Global Constraints

- Work in `web/` only; preserve API formats, IDs, matching behavior, and authorization.
- Do not add username or general text search to the catalog. Keep chat search separate from catalog filters.
- Catalog remains card-first and shows one recommendation at a time.
- Custom skills must resolve to the existing skill relation; matching ignores case and surrounding/repeated whitespace.
- A favorite is not a like or a match. Do not add mass mailing.

## Review Focus

- `SQL`, `sql`, and whitespace variants must resolve to the same skill without duplicate relations.
- Changing a filter must not leave an old recommendation visible or duplicate acted cards.
- Saving a person/project must not create a match; opening/removing favorites must remain actionable.
- A mutual match must show both participant and project context and lead to the authorized chat.
- A response state must not claim confirmed membership before the existing API confirms it.

---

## Phase D — Catalog filters and Favorites

### Task D1: Make catalog filters and saved cards predictable

**Files:**

- Modify: `web/src/pages/catalog/CatalogPage.tsx`
- Modify: `web/src/features/skills/ui/SkillPicker.tsx`
- Modify: `web/src/features/discovery-cards/ui/DiscoveryCard.tsx` only for confirmed presentation gaps
- Modify: `web/src/pages/favorites/FavoritesPage.tsx`
- Modify: `web/src/styles/global.css`
- Test: `web/src/pages/catalog/CatalogPage.api.test.tsx`, `web/src/pages/favorites/FavoritesPage.test.tsx`, `web/src/features/skills/ui/SkillPicker.test.tsx`

**Interfaces:** Keep existing catalog filter types, canonical skill IDs, `DiscoveryCard` actions, and favorite APIs. No username query parameter is introduced.

- [x] Keep role filtering single-select: the existing profile, project, and recommendation endpoints accept one scalar `role_id`; do not add checkboxes that imply unsupported multi-role filtering. Catalog tests cover role plus work-format values, filters surviving panel close/reopen, and absence of username/general search parameters.
- [x] Add skill tests for case and surrounding/repeated-whitespace variants and normalized custom-skill creation; assert normalized API input and selection of one canonical skill ID.
- [x] Verify catalog/Favorites tests cover one-card progression, opening/removing a saved card, favorite actions separate from match actions, and accessible specialist/project selection; assert routes, API calls and labels.
- [x] Run `npm test -- --run src/pages/catalog/CatalogPage.api.test.tsx src/pages/favorites/FavoritesPage.test.tsx src/features/skills/ui/SkillPicker.test.tsx` from `frontend/web/`; the new whitespace regressions failed before the implementation.
- [x] Implement the confirmed gap: trim and collapse whitespace in skill queries and custom-skill creation before API calls. Keep the existing single-role accordion, work-format control, canonical skill filtering, one-card progression, and saved-card presentation.
- [x] Rerun the targeted tests, full `npm test -- --run`, and `npm run build` from `frontend/web/`; manually inspect Catalog and Favorites at 1440×1024, 768×1024, and 390×844.
- [x] From `frontend/`, stage only this task's files and commit as `feat(web): improve catalog filters and favorites`.

**Acceptance:** Filters work without canonical capitalization, no username search exists, discovery remains one-card-at-a-time, and saved cards can be opened and removed without changing match state.

**Rollback:** Revert only Phase D if filtering, recommendation progression, or favorite state regresses.

## Phase E — Match cards and mutual-match feedback

### Task E1: Clarify match outcomes and actions

**Files:**

- Modify: `web/src/pages/catalog/CatalogPage.tsx`
- Modify: `web/src/pages/matches/MatchesPage.tsx`
- Modify: `web/src/styles/global.css`
- Test: `web/src/pages/catalog/CatalogPage.api.test.tsx`, `web/src/pages/matches/MatchesPage.test.tsx`

**Interfaces:** Preserve existing swipe, match, join, and chat APIs. Keep `/chat/:matchId` authorization unchanged.

- [ ] Add match tests `separates responses from mutual matches` and `renders empty, accepted, hidden, and undo states`; assert each state has its correct action and status.
- [ ] Add a fixture test `labels specialist role separately from sought project roles`; use a specialist role/headline plus a project seeking a different role and assert “Frontend” has clear context.
- [ ] Add match test `opens chat from a contextual mutual-match card`; assert both participants/project context, primary “Открыть чат”, and no “Принять участие” label on matched cards.
- [ ] Add test `distinguishes sent response from confirmed membership`; assert dismissal is keyboard accessible and “Перейти к мэтчам” and “Продолжить каталог” are separately named and visually differentiated.
- [ ] Run `npm test -- src/pages/catalog/CatalogPage.api.test.tsx src/pages/matches/MatchesPage.test.tsx` from `frontend/web/`; new regression assertions must fail before implementation.
- [ ] Implement match labels, card hierarchy, and responsive actions from the captured inventory. Remove the confusing “Принять участие” match-card CTA as requested, keep “Открыть чат” as the matched-card action, and leave the join endpoint/authorization unchanged. Record that this leaves no web UI entry point for project membership; do not invent a replacement action or claim the membership flow is complete.
- [ ] Rerun the same test command and `npm run build` from `frontend/web/`; manually verify the match flow at 1440×1024, 768×1024, and 390×844.
- [ ] From `frontend/`, stage only this task's files and commit as `feat(web): clarify match cards`.

**Acceptance:** Users understand how a mutual match happened, which person and project it concerns, what a response means, and how to continue to the authorized chat. The confusing join CTA is absent; the API remains unchanged, and the lack of a web membership entry point is explicitly documented.

**Rollback:** Revert only Phase E presentation changes; do not change backend match or membership APIs.
