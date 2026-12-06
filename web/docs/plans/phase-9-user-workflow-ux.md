# Web Phase 9 — User Workflow and UX Completion Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement the linked subplans task-by-task. Keep backend and web commits in their separate repositories; stage only files listed by the active task.

**Goal:** Make profile setup, skill entry, discovery, favorites and project management clear and complete for an MVP user.

**Architecture:** Keep the web UI on the existing React/Vite client and FastAPI contracts. Add one authenticated backend skill create-or-get contract because arbitrary skills cannot currently be stored by ordinary users; all cards continue to reference skills by ID. Reuse the existing design tokens and card actions rather than introducing a second visual system.

**Tech Stack:** React, TypeScript, Vite, Vitest, FastAPI, SQLAlchemy, Alembic, PostgreSQL.

**Spec:** User requirements recorded in the Codex conversation on 2026-12-03; current contracts in `PLAN.md`, `frontend/web/docs/plans/phase-2-cards-catalog.md`, `frontend/web/docs/plans/phase-5-integration-hardening.md`, `backend/docs/plans/phase-2-cards-catalog.md` and `backend/core-api/docs/api.md`.

## Global Constraints

- Keep `backend/` and `frontend/web/` as separate Git repositories; commit changes separately.
- Preserve pre-existing working-tree changes. In particular, do not include unrelated email-verification edits in `src/shared/lib/auth/` in any Phase 9 commit; stage only files listed by the active task.
- Do not modify `frontend/ios/`.
- Keep the existing `/api/v1` API prefix and ID-based `ProfileSkill`/`ProjectSkill` relations.
- Do not replace API-backed cards with local mock data.
- Keep the existing authentication, rate limits, authorization, input validation and safe error handling.
- Use existing Matchmaker color/type tokens in `src/styles/global.css`; do not add a separate design system.
- A completed profile is published when saved; users do not choose between draft and published states.
- A completed project is published automatically; its owner controls availability with one activate/deactivate action backed by `status=open|closed`.
- Project skills are requirements for people joining the project. Keep them and label them as requirements; do not remove them.
- A custom skill becomes a normal searchable catalog skill and is linked to cards by its returned catalog ID.
- Create custom skills only from profile/project forms; catalog filters search the shared list but do not create unreferenced skills.

## Review Focus

- A skill entered in mixed case resolves to one canonical catalog record, appears in profile/project cards and filters those cards by ID.
- A custom-skill creation race or duplicate spelling cannot create duplicate catalog entries; invalid/blank/oversized values are rejected and creation is rate-limited.
- On a slow or failed crop/upload, the previous photo remains visible; portrait and landscape images are not stretched, and canceling crop does not replace the saved photo.
- After a like/pass, the one-card discovery queue advances without showing an already-acted card again, including at page boundaries and after filter changes.
- Favorite/detail actions respect ownership and current project state; users without an active project get a clear explanation instead of a broken specialist-like action.

---

## Phase Map

| Phase | Subplan | Result | Dependency |
|---|---|---|---|
| 9A | `phase-9a-skills-and-filters.md` | Roadmap/handoffs align, then users can add skills; forms and filters share canonical IDs and clear requirement/filter controls. | Approval of Phase 9 plan |
| 9B | `phase-9b-profile-setup-and-navigation.md` | Profile setup publishes on save, photo crop works, and profile navigation is simplified. | 9A skill picker |
| 9C | `phase-9c-discovery-favorites-and-projects.md` | Catalog is a one-card queue; favorites open useful cards; project management and navigation match the site. | 9A skill data; 9B publication behavior |

## Contract and Product Decisions

- Backend currently exposes `GET /skills` to normal users and reserves `POST /admin/skills` for admins. Phase 9A adds authenticated, rate-limited create-or-get behavior so a user-created skill is immediately usable by existing ID-based profile, project and filter APIs.
- The shared roadmap currently describes publication as separate from discovery mode and earlier plans expose visibility controls. This phase proposes removing the user-facing draft/published selector and publishing complete cards automatically. Phase 9A Task 0 updates the shared `PLAN.md` and named phase handoff docs after approval and before code changes; the backend visibility contract remains backward-compatible.
- Project `visibility` and `status` are separate backend fields. The UI will publish a completed project automatically and expose only the owner-facing activation state (`open`/`closed`) as “Активировать карточку проекта” / “Деактивировать карточку проекта”.
- Project role requirements remain multi-select checkboxes. Catalog role filtering remains single-select because current list/recommendation endpoints accept one `role_id`; multi-role catalog filtering needs a separate API contract and is not included here.
- Existing `/sessions` remains available by route; only the redundant “Активные сессии” button on the profile card is removed.

## Acceptance Criteria

- All requirements from the user request map to exactly one of Phases 9A–9C.
- Each subplan can be implemented and reviewed independently in its dependency order.
- Phase 9A Task 0 resolves current roadmap/handoff conflicts before implementation begins.
- Backend `pytest` and `ruff check`, web `npm test` and `npm run build`, plus the planned `npm audit`, pass or have clearly recorded pre-existing findings; local browser acceptance covers setup, discovery, favorites and project lifecycle after 9C.
- No iOS files or unrelated changes are included.

## Rollback

Keep the backend skill endpoint additive and preserve `GET /skills` plus existing ID-based contracts. If the web crop or card-detail flow fails acceptance, revert only that phase's separate web commit. Any skill-name migration must have a reversible Alembic downgrade and must preserve profile/project skill references.
