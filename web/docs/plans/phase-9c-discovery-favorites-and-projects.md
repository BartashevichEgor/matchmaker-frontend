# Web Phase 9C — Discovery, Favorites and Project Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` after Phases 9A and 9B. Implement task-by-task in the standalone web repository and stage only files listed by the active task.

**Goal:** Show one discovery card at a time, make favorites actionable, and make project management and navigation consistent with profile pages.

**Architecture:** Keep the existing recommendation/swipe/favorite APIs. Change the catalog presentation into a bounded queue, reuse card presentation/actions in catalog and favorites, and add authenticated detail routes backed by existing public profile/project read endpoints.

**Tech Stack:** React, TypeScript, React Router, existing cards/matching/favorites API clients, Vitest, Testing Library.

**Spec:** `frontend/web/docs/plans/phase-9-user-workflow-ux.md`, user requirements recorded 2026-12-03, `frontend/web/src/pages/catalog/CatalogPage.tsx`, `frontend/web/src/pages/favorites/FavoritesPage.tsx`, and `frontend/web/src/pages/projects/ProjectsPage.tsx`.

## Global Constraints

- Keep `/api/v1`; do not change swipe, match, favorite or chat authorization contracts.
- Continue to use backend results; do not generate placeholder cards.
- Keep like/pass idempotency and disable duplicate in-flight actions.
- Specialist like/pass requires the viewer’s own published, active project; preserve that backend rule and give a clear recovery path.
- A project owner can only activate/deactivate their own card; blocked cards stay non-actionable.
- Use router-internal navigation state for return paths; do not trust an arbitrary URL redirect.
- Catalog discovery filters remain role, skill and work format; do not add username or general text search.
- Reuse existing Matchmaker design tokens, spacing, focus styles and responsive breakpoints.

## Review Focus

- One and only one recommendation card is visible at a time; after either action the next unseen card appears.
- Page boundaries, no-results, retries and filter changes do not repeat cards or leave the queue permanently loading.
- A favorite can open the same full card detail, then be liked/passed or removed from favorites; inaccessible/withdrawn cards show a safe not-found state.
- Users without an active project can browse saved specialist details but cannot send project-owner actions.
- Closing/deactivating a project immediately removes its active discovery state without confusing the owner about publication.

---

### Task 1: Convert the catalog into a one-card recommendation queue

**Files:**
- Modify: `frontend/web/src/pages/catalog/CatalogPage.tsx`
- Modify: `frontend/web/src/pages/catalog/CatalogPage.api.test.tsx`
- Create: `frontend/web/src/shared/ui/SegmentedTabs.tsx`
- Create: `frontend/web/src/shared/ui/SegmentedTabs.test.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: current `getRecommendedProjects`, `getRecommendedCandidates`, `swipeDeveloperToProject` and `swipeProjectToDeveloper` APIs.
- Produces: a single current card with queue state over bounded API pages; like/pass advances to the next unseen card. `SegmentedTabs<T>` accepts `{ items: { value: T; label: string }[]; value: T; ariaLabel: string; onChange(value: T): void }`, renders a labeled button group with `aria-pressed`, and supports native keyboard activation.

- [ ] Add catalog tests asserting exactly one recommendation card is in the DOM; successful pass and like remove the acted ID and show the next unseen item; page boundaries append without duplicate IDs; empty state appears after all pages; failed fetch leaves a retry action; and changing mode or any filter clears old cards and restarts at offset 0.
- [ ] Run the catalog API tests and verify list-rendering cases fail before implementation.
- [ ] Replace `visibleProjects.map`/`visibleProfiles.map` presentation with one current card and a queue cursor. Keep at most one current page in memory, skip IDs in the acted set before display, and fetch the next offset only when no unseen item remains in that page.
- [ ] Keep the queue bounded, reset it when mode/filter changes, and preserve swipe error and mutual-match behavior.
- [ ] Use one accessible `SegmentedTabs` component for catalog and favorites; style selected/unselected buttons with existing red/cream tokens and assert the group label and `aria-pressed` selected state.
- [ ] Restyle the “Проекты / Специалисты” switcher as one selected/unselected control matching the app palette; remove or replace the “Ещё” list pagination action.
- [ ] Run `npm test -- --run src/pages/catalog/CatalogPage.api.test.tsx` and `npm run build`; expect each action to reveal exactly one next card.
- [ ] Commit only the Task 1 web files as `feat(web): show discovery cards one at a time`; do not stage unrelated working-tree changes.

### Task 2: Add full public card details and reuse card actions in favorites

**Files:**
- Modify: `frontend/web/src/shared/lib/api/cards-api.ts`
- Modify: `frontend/web/src/shared/lib/api/cards-api.test.ts`
- Create: `frontend/web/src/features/discovery-cards/ui/DiscoveryCard.tsx`
- Create: `frontend/web/src/pages/card-detail/ProfileCardDetailPage.tsx`
- Create: `frontend/web/src/pages/card-detail/ProjectCardDetailPage.tsx`
- Modify: `frontend/web/src/pages/favorites/FavoritesPage.tsx`
- Modify: `frontend/web/src/pages/favorites/FavoritesPage.test.tsx`
- Modify: `frontend/web/src/shared/ui/SegmentedTabs.tsx`
- Test: `frontend/web/src/shared/ui/SegmentedTabs.test.tsx`
- Modify: `frontend/web/src/app/router.tsx`
- Modify: `frontend/web/src/pages/catalog/CatalogPage.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: `GET /profiles/{user_id}`, `GET /projects/{project_id}`, favorites and swipe APIs.
- Produces: `getPublicProfile(userId: number, signal?: AbortSignal): Promise<PublicProfile>` and `getProject(projectId: number, signal?: AbortSignal): Promise<Project>`; detail routes `/profiles/:userId` and `/projects/:projectId`; `type DiscoveryCardProps = ({ kind: "profile"; card: PublicProfile } | { kind: "project"; card: Project }) & { saved: boolean; onSwipe(decision: SwipeDecision): void; onFavorite(saved: boolean): void }` so each card uses the correct ID, labels and action API.

- [ ] Add API tests asserting `getProject(id)` and `getPublicProfile(id)` call existing ID-specific routes and return typed records. Add page tests asserting profile details show name, role, bio, experience, interests, work format, skills, avatar and safe GitHub link; project details show logo when present, kind, title, description, work format, commitment, safe website, sought roles and required skills; favorites navigate to matching detail IDs; removing a favorite updates server/UI; like/pass calls the correct endpoint with correct ID; 404 shows not-found; and specialist swipe is blocked with a recovery link without an open published project. Accept a return path only when it is exactly `/feed` or `/favorites`; otherwise use `/feed`.
- [ ] Run card/favorites tests and confirm the current text-only project favorite and non-navigable profile favorite fail the new cases.
- [ ] Extract reusable full card content and favorite/swipe actions; add a visible “Подробнее” link from each catalog recommendation and favorite card to the matching detail route; allow favorite removal without hiding failures.
- [ ] Load details from existing authorized endpoints, use safe in-app return state with a fixed fallback, and keep token-bearing data out of URLs.
- [ ] On a like/pass from a favorite, show the result and keep favorite state explicit; do not silently turn a favorite into a match or remove it unless the user selects that action.
- [ ] Run `npm test -- --run src/pages/favorites/FavoritesPage.test.tsx src/pages/catalog/CatalogPage.api.test.tsx src/shared/lib/api/cards-api.test.ts` and `npm run build`; expect full details and all three actions to work.
- [ ] Commit only the Task 2 web files as `feat(web): make saved cards actionable`; do not stage unrelated working-tree changes.

### Task 3: Rework project card management and route back to the profile

**Files:**
- Modify: `frontend/web/src/pages/projects/ProjectsPage.tsx`
- Modify: `frontend/web/src/pages/projects/ProjectsPage.test.tsx`
- Modify: `frontend/web/src/pages/projects/CreateProjectPage.tsx`
- Modify: `frontend/web/src/pages/projects/CreateProjectPage.test.tsx`
- Modify: `frontend/web/src/pages/profile/ProfilePage.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: existing `GET /projects/mine`, `POST/PUT /projects`, `PATCH /projects/{id}/status`, and profile/project detail presentation.
- Produces: readable project overview with a profile return link and one owner status action labeled “Активировать карточку проекта” or “Деактивировать карточку проекта”.

- [ ] Add project tests asserting all available card fields render under named labels; profile return goes to `/profile`; create sends `visibility="published"` and returned API status is `open`; activation/deactivation sends `open`/`closed` exactly once; deactivated projects no longer appear in `/feed` recommendations; blocked cards show moderation status and no enabled action; draft/hidden legacy cards offer edit-to-publish guidance rather than a misleading activate action.
- [ ] Run project tests and confirm current unformatted status text and generic open/close controls fail the new expectations.
- [ ] Render logo (when present), title, kind, description, work format, commitment, safe website link, sought roles and required skills as labeled sections consistent with the profile card; add “Вернуться к профилю”.
- [ ] Remove the confusing publication selector; set new completed projects to `visibility=published` and `status=open`. For existing cards, preserve the current API status rules and make activation explicitly update `open|closed`.
- [ ] For completed edits as well as new cards, send `visibility="published"`; preserve a closed card's `status=closed` during edits and keep `status=open|closed` as the only owner-facing availability switch.
- [ ] Replace raw status/visibility text and “Открыть проект / Закрыть проект” with one state-aware lifecycle message/action: published+open says “Карточка активна” and offers “Деактивировать карточку проекта”; published+closed says “Карточка неактивна” and offers “Активировать карточку проекта”; draft/hidden offers an edit link explaining that saving the completed card publishes it; blocked shows moderation guidance and no status action. Activation changes only `status` and is protected by pending/error handling.
- [ ] Add clear spacing below the final form control before “Сохранить проект”; keep its disabled/saving behavior.
- [ ] Run project tests, full `npm test`, and `npm run build`; expect owner, blocked, mobile and navigation cases to pass.
- [ ] Commit only the Task 3 web files as `feat(web): polish project card lifecycle`; do not stage unrelated working-tree changes.

### Task 4: Browser acceptance for Phase 9

**Files:**
- Test: `frontend/web/src/pages/profile-and-catalog-pages.test.tsx`
- Test: `frontend/web/src/pages/catalog/CatalogPage.api.test.tsx`
- Test: `frontend/web/src/pages/favorites/FavoritesPage.test.tsx`
- Test: `frontend/web/src/pages/projects/ProjectsPage.test.tsx`
- Modify: `frontend/web/README.md`

- [ ] Run `npm test`, `npm run build` (includes TypeScript project checks), and `npm audit`; record pre-existing audit findings separately from Phase 9 regressions.
- [ ] With the local API/web stack and two disposable verified accounts (project owner with published active project; developer with published profile; use local Mailpit to verify them), verify profile → project → profile navigation; one-card pass/like; favorites open/like/pass/remove; project activate/deactivate and disappearance from recommendations after deactivation; photo crop including EXIF-rotated input and circular non-stretched display; and layout at 1440×900 desktop and 375×812 mobile viewports. Use no production accounts or data.
- [ ] Verify no visible dead controls, text-only project favorites, repeated cards or draft/publish confusion remain; document any backend/API blocker rather than mocking it.
- [ ] Record the local environment, viewport sizes, browser version, pass/fail for each workflow, and any blocker (without credentials or personal data) in `frontend/web/README.md`.
- [ ] Commit only `frontend/web/README.md` as `docs(web): record phase 9 acceptance`; do not stage unrelated working-tree changes.

## Exit Criteria

- Catalog displays one actionable recommendation at a time and advances after pass/like.
- Catalog modes and favorites tabs look intentional and consistent with the site.
- Saved projects and profiles open full card details and expose useful actions.
- Project management reads like a card, explains its requirements and links back to the profile.
- New project cards publish/activate by default; the owner sees one clear deactivate/activate control.

## Rollback

Keep detail routes additive and retain the current API-backed list endpoints. If queue advancement fails, restore the previous card rendering behind the same catalog page while preserving already successful swipe results. Never roll back by restoring static mock cards or weakening ownership checks.
