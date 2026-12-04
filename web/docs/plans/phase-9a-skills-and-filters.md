# Web Phase 9A — Skills and Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement task-by-task after Phase 9 is approved. Keep backend and web commits separate; stage only files listed by the active task.

**Goal:** Let users choose existing skills or add a new one, then use that same skill consistently in profiles, projects and catalog filters.

**Architecture:** Add an authenticated create-or-get API that returns the canonical `CatalogRead` ID. Extend the existing `SkillPicker` with an explicit add option when no matching skill exists; profile, project and filter forms continue to submit skill IDs through existing contracts.

**Tech Stack:** FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL, React, TypeScript, Vitest.

**Spec:** `frontend/web/docs/plans/phase-9-user-workflow-ux.md`, user requirements recorded 2026-12-03, `backend/core-api/app/api/catalogs.py` and `frontend/web/src/features/skills/ui/SkillPicker.tsx`.

## Global Constraints

- Preserve `/api/v1`, existing `GET /skills`, and profile/project skill payloads containing `skill_id`.
- New skill creation requires an authenticated, verified user and is rate-limited.
- Trim input, reject blank values, and cap names at 80 characters; identity comparison is case-insensitive and the existing canonical display name wins on a match.
- Create custom skills only from profile/project forms; catalog filters only search/select existing canonical skills, so filtering cannot create a skill that matches no card.
- Never send raw skill text as a profile/project relation or catalog filter; use the returned catalog ID.
- Do not change matching semantics: project skills remain required-skill IDs and profile skills remain user-skill IDs.
- Keep the profile's single `role_id` selection single-choice; only project `role_ids` use multi-select checkboxes, and catalog role filter remains one `role_id`.
- Use semantic, keyboard-accessible controls and existing Matchmaker tokens.

## Review Focus

- “sql”, “SQL”, leading/trailing whitespace, and Unicode casefold equivalents resolve to one skill ID and do not produce duplicate chips.
- Concurrent create requests for the same normalized name return the same catalog item without a duplicate row.
- A failed or throttled create leaves the typed value available and presents a safe retryable message.
- A custom skill saved to either a profile or project is searchable in filters and maps back to its catalog name.
- Role and work-format controls remain usable on narrow screens and keyboard-only input.

---

### Task 0: Align the approved product contract and roadmap

**Files:**
- Modify: workspace `PLAN.md`
- Add: `frontend/web/docs/plans/phase-9-user-workflow-ux.md`
- Add: `frontend/web/docs/plans/phase-9a-skills-and-filters.md`
- Add: `frontend/web/docs/plans/phase-9b-profile-setup-and-navigation.md`
- Add: `frontend/web/docs/plans/phase-9c-discovery-favorites-and-projects.md`
- Modify: `frontend/web/docs/plans/phase-2-cards-catalog.md`
- Modify: `backend/docs/plans/phase-2-cards-catalog.md`
- Modify: `backend/docs/plans/2026-12-03-post-audit-product-flow.md`

**Interfaces:**
- Consumes: approved Phase 9 overview and subplans.
- Produces: roadmap and handoff docs that distinguish the user-facing web flow from backward-compatible API visibility fields and state the approved custom-skill behavior.

- [ ] Update workspace `PLAN.md` to link Phase 9 and replace the post-audit “no free-form skill records” acceptance with canonical create-or-get skill records, ID-based card relations and searchable filters; update its web-plan location convention to `frontend/web/docs/plans/`.
- [ ] Update both Phase 2 card plans to clarify that backend/API visibility enums remain for compatibility, while the web publishes completed profile/project cards automatically and owners control project availability through `open|closed` status.
- [ ] Update the post-audit handoff to specify custom skill create-or-get and casefolded ID search without changing matching semantics.
- [ ] Run `rg -n "no free-form|draft|hidden|published|visibility|status|custom skill|skill creation" PLAN.md frontend/web/docs/plans/phase-2-cards-catalog.md backend/docs/plans/phase-2-cards-catalog.md backend/docs/plans/2026-12-03-post-audit-product-flow.md`; resolve conflicting web-product statements while retaining the documented backend enum/API compatibility and ID-based matching contract.
- [ ] Commit only repository-owned plan files in their respective backend/web repositories with `docs: align phase 9 card and skills contracts`; the workspace `PLAN.md` is outside Git and remains a workspace document. Do not stage unrelated changes.

### Task 1: Add safe backend skill create-or-get API

**Files:**
- Modify: `backend/core-api/app/api/catalogs.py`
- Modify: `backend/core-api/docs/api.md`
- Modify: `backend/core-api/app/schemas.py`
- Modify: `backend/core-api/app/models.py`
- Modify: `backend/core-api/app/cli.py` so seed skills populate normalized identity
- Modify: `backend/core-api/migrations/env.py` so Alembic ignores only the three retained migration snapshot tables during schema drift checks
- Create: `backend/core-api/migrations/versions/<generated_revision>_normalize_skill_identity.py`
- Test: `backend/core-api/tests/test_cards.py`
- Test: `backend/core-api/tests/test_concurrency.py`
- Test: `backend/core-api/tests/test_migrations.py`

**Interfaces:**
- Consumes: existing `CatalogRead`, `VerifiedUser`, `Db`, and `Skill` model.
- Produces: `POST /api/v1/skills` with JSON `{ "name": string }` returning the canonical `{ "id": number, "name": string }` item; an existing case-insensitive match returns the existing item rather than creating another.

- [ ] Add functional tests in `tests/test_cards.py`: `test_create_skill_reuses_casefolded_existing_item` asserts trimmed `STRASSE` reuses the ID of canonical `Straße`; `test_skill_search_uses_casefolded_name` asserts query `STRASSE` finds canonical `Straße`; `test_create_skill_rejects_blank_and_overlong_names` asserts 422 and no row; `test_create_skill_requires_verified_user` asserts anonymous gets 401 and registered-but-unverified gets 403; `test_create_skill_is_rate_limited` uses one user for the 20/hour user budget and multiple verified users sharing the test client IP for the 60/hour IP budget, asserting 429 and `Retry-After` at each boundary. Add `test_concurrent_create_skill_returns_one_catalog_item` in `tests/test_concurrency.py`, skipped outside PostgreSQL like the existing race tests; assert concurrent responses resolve to one ID and one row. Add a migration round-trip test that seeds case-variant skills with profile/project references at the migration parent, upgrades and asserts canonical merges, then downgrades and asserts exact original rows and relations.
- [ ] Run `pytest tests/test_cards.py tests/test_concurrency.py tests/test_migrations.py -q` from `backend/core-api/`; expect the new endpoint test to fail with 404 and migration round-trip coverage to fail before schema work.
- [ ] From `backend/core-api/`, generate the next Alembic revision with `alembic revision -m "normalize skill identity"`, run `alembic heads` and confirm it is the only head. Add `Skill.normalized_name` as a nullable `String(240)`, populate every existing skill as Unicode `name.casefold()`, snapshot each collision group in `skill_casefold_backup(id,name,normalized_name)` plus affected relations in `profile_skill_casefold_backup(profile_id,skill_id,level)` and `project_skill_casefold_backup(project_id,skill_id,weight)`, then merge. Keep the lowest-ID skill/display name canonical; merge duplicate relations per profile/project using max level/weight. Set surviving `normalized_name` values non-null and add a unique database constraint/index. Update admin skill edits and CLI seed paths to maintain `normalized_name`; downgrade restores exact snapshots before dropping backup tables. Run downgrade only with writes quiesced; after application writes, restore a database snapshot and replay required changes rather than overwriting live data from stale migration snapshots.
- [ ] Update `GET /api/v1/skills?q=...` to trim and casefold the query, then search `Skill.normalized_name` so queries such as `STRASSE` find canonical `Straße`; return display `name` unchanged.
- [ ] Implement `POST /api/v1/skills` for `VerifiedUser`: trim and validate the 80-character name, create-or-get by `normalized_name`, apply the proposed initial limits of 20 creates per user per hour and 60 per IP per hour using the existing limiter and `request.client.host` (fallback to “unknown” if absent; never trust an arbitrary forwarded-IP header), and return canonical `CatalogRead` with HTTP 200 for both creation and reuse. Handle a uniqueness race by rolling back and returning the winning canonical item; return 429 with `Retry-After` when limited.
- [ ] Document the request/response, auth, Unicode casefold search semantics and exact initial rate limits in `backend/core-api/docs/api.md`.
- [ ] From `backend/core-api/`, run `pytest tests/test_cards.py tests/test_concurrency.py tests/test_migrations.py -q` and `ruff check .`; expect functional/migration checks to pass, with the concurrency test running on PostgreSQL.
- [ ] Commit only the Task 1 backend files as `feat(api): allow users to add catalog skills`; do not stage unrelated working-tree changes.

### Task 2: Add custom-skill creation to the shared picker

**Files:**
- Modify: `frontend/web/src/shared/lib/api/cards-api.ts`
- Modify: `frontend/web/src/shared/lib/api/cards-api.test.ts`
- Modify: `frontend/web/src/features/skills/ui/SkillPicker.tsx`
- Test: `frontend/web/src/features/skills/ui/SkillPicker.test.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: Phase 9A backend `POST /skills` and existing `searchSkills(query)`.
- Produces: `createSkill(name: string, signal?: AbortSignal): Promise<CatalogItem>` and `SkillPicker` prop `allowCreate?: boolean` (default `false`); only profile/project forms pass `allowCreate={true}`, and success selects the returned ID.

- [ ] Add `createSkill_sends_trimmed_name_and_returns_catalog_item` in `cards-api.test.ts`; picker tests assert focus lists catalog items, Enter selects an existing result, Enter creates an unknown value only when `allowCreate` is true, mixed-case exact matches select the canonical ID, duplicate IDs yield one chip, and failure retains the query with an announced error.
- [ ] Run the focused Vitest files and verify the new cases fail before implementation.
- [ ] Implement an explicit “Добавить «…»” option only when `allowCreate` is true and no exact case-insensitive catalog match exists; disable it while pending and retain the query if creation fails.
- [ ] On focus with an empty query, show the first bounded catalog page (up to 100 items); typing searches `GET /skills?q=…`, including custom skills created elsewhere. Catalog filters keep `allowCreate` false.
- [ ] Style selected chips and add option using existing tokens; preserve combobox/listbox keyboard and ARIA behavior.
- [ ] Run `npm test -- --run src/features/skills/ui/SkillPicker.test.tsx src/shared/lib/api/cards-api.test.ts` and `npm run build`; expect all checks to pass.
- [ ] Commit only the Task 2 web files as `feat(web): add custom catalog skills`; do not stage unrelated working-tree changes.

### Task 3: Apply consistent skill and requirement controls

**Files:**
- Modify: `frontend/web/src/pages/profile/CreateProfilePage.tsx`
- Modify: `frontend/web/src/pages/projects/CreateProjectPage.tsx`
- Modify: `frontend/web/src/pages/catalog/CatalogPage.tsx`
- Test: `frontend/web/src/pages/profile-and-catalog-pages.test.tsx`
- Test: `frontend/web/src/pages/projects/CreateProjectPage.test.tsx`
- Test: `frontend/web/src/pages/catalog/CatalogPage.api.test.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: shared `SkillPicker` create-or-get behavior from Task 2.
- Produces: profile/project forms and catalog filters that all submit the same canonical skill IDs.

- [ ] Add `savesCustomSkillIdOnProfile` and `savesCustomSkillIdAsProjectRequirement` asserting the returned canonical ID is submitted; `filtersByCustomSkillId` asserting the filter sends that ID and returns the matching card; accordion tests assert roles are multi-select, work format is keyboard operable, and catalog filters cannot create skills.
- [ ] Run the focused page tests and confirm the custom ID/control expectations fail.
- [ ] Keep the profile's single role selection; in project creation, keep `role_ids` as multi-select checkboxes in one “Ищем роли” accordion. Relabel project skills “Требуемые навыки проекта” with helper text that explains these are requested technologies for a potential teammate.
- [ ] Move the catalog role and work-format filters into clear, matching accordions; present project role requirements as checkboxes; use the same accordion treatment for work-format choices in profile/project forms. Keep catalog role selection single-choice to match current `role_id` API semantics.
- [ ] Run the three focused page suites and `npm run build`; expect skill create → save → filter flow and keyboard operation to pass.
- [ ] Commit only the Task 3 web files as `feat(web): unify role and skill filters`; do not stage unrelated working-tree changes.

## Exit Criteria

- A user can add an absent skill without leaving the form.
- The skill is persisted and searchable through the existing catalog endpoint.
- Project skill copy explains requirements, and role/work-format controls are clear accordions.
- No free-form value bypasses server validation or ID-based storage.

## Rollback

Keep the picker add option behind the additive API method; `GET /skills` and existing skill selection continue to work. Downgrade the normalized-identity migration only with writes quiesced and restore its snapshots; after application writes, restore a database snapshot and replay required changes. Do not delete skill relations to make the migration pass.
