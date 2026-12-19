# Web UX Phases B–C — Profile and Project Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep each phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make profile setup, photo handling, and the owner's personal/project pages clear and consistent on desktop, tablet, and mobile.

**Architecture:** Preserve existing profile/project API contracts and photo cropper. Phase B owns profile creation; Phase C shares only the presentational owner header and clarifies project lifecycle controls.

**Tech Stack:** React 18, TypeScript, React Router, Vitest, Testing Library, existing CSS tokens.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md).

## Global Constraints

- Work in `web/` only. Do not change backend/iOS, auth, API, storage, or authorization contracts.
- Profile/project creation publishes on successful completion; do not add a draft path.
- Preserve photo type/size rules, crop, preview, replace, delete, and upload failure behavior.
- Do not reopen Figma; unverified states in the inventory are not implementation requirements.

## Review Focus

- Missing required profile fields show actionable errors and keep the user on the relevant step.
- Optional API-backed profile fields, including photo, experience and interests, remain reachable on compact viewports.
- The Figma marks About optional, but backend onboarding currently requires non-empty `bio` for a profile to be complete. Keep the field required until the backend contract changes; otherwise users loop back to profile creation after save.
- Education and courses are deferred: the current backend `ProfileUpdate` contract has no fields or persistence for them, so the web client must not imply that those values are saved.
- Replacing/removing a photo updates the preview and server state without stretching the image.
- Project visibility and recruitment availability remain distinct owner-controlled states.
- Only the authenticated owner sees edit and lifecycle actions.

---

## Phase B — Profile setup and photo flow

### Task B1: Make profile creation and photo selection clear

**Files:**

- Modify: `web/src/pages/profile/CreateProfilePage.tsx`
- Modify: `web/src/features/skills/ui/SkillPicker.tsx` only for profile-form interaction gaps confirmed in Phase 0
- Modify: `web/src/features/profile-photo/ui/ProfilePhotoCropper.tsx` only for confirmed display/interaction gaps
- Modify: `web/src/styles/global.css`
- Test: `web/src/pages/profile-and-catalog-pages.test.tsx`, `web/src/features/skills/ui/SkillPicker.test.tsx`, `web/src/features/profile-photo/ui/ProfilePhotoCropper.test.tsx`

**Interfaces:** Keep current `ProfileInput`, role IDs, skill IDs, and photo API. Do not add new form fields or relax server validation.

- [x] Add/update profile-form tests `shows actionable errors for missing required names` and `saves selected role and skills`; assert required About and optional photo, experience, and interests remain available and errors keep the user on the failing step.
- [x] Keep About required until backend onboarding no longer requires non-empty `bio`; the update schema accepts empty text, but onboarding would otherwise send users back to profile creation. Do not add client-only education/course fields; track them as backend contract dependencies before exposing them as saved profile data.
- [x] Assert the profile form has no nonfunctional “Что означают роли” control; keep role labels visible and understandable in the picker.
- [x] Add/update photo tests `rejects unsupported or oversized source images`, `previews a square crop`, `replaces and deletes the selected photo`, and `keeps the crop dialog open after upload failure`; use the existing API limits.
- [x] Run `npm test -- src/pages/profile-and-catalog-pages.test.tsx src/features/skills/ui/SkillPicker.test.tsx src/features/profile-photo/ui/ProfilePhotoCropper.test.tsx` from `frontend/web/`; the new regression assertions must fail before implementation.
- [x] Use the existing role catalog to make role choices scannable and return the selected role to the form; do not invent role categories absent from API/Figma evidence.
- [x] Fix only confirmed crop/preview, step-error, and mobile/tablet sticky-footer/scroll defects; preserve the API file contract.
- [x] Rerun the same tests and `npm run build` from `frontend/web/`; verify the form and photo preview at 1440×1024, 768×1024, and 390×844.
- [x] From `frontend/`, stage only this task's files and commit as `feat(web): clarify profile setup and photo flow`.

**Acceptance:** A user can complete and publish a profile, understand role choices, use existing photo operations, and reach all supported fields without clipping at supported viewports. About remains required to match the current onboarding contract. Education and courses remain deferred until backend persistence is available.

**Rollback:** Revert only Phase B if form validation, photo API behavior, or upload recovery regresses.

## Phase C — Owner profile and project card

### Task C1: Share owner identity and clarify project lifecycle

**Files:**

- Create: `web/src/entities/profile/ui/OwnerProfileHeader.tsx`
- Modify: `web/src/pages/profile/ProfilePage.tsx`
- Modify: `web/src/pages/projects/ProjectsPage.tsx`
- Modify: `web/src/pages/projects/CreateProjectPage.tsx`
- Modify: `web/src/styles/global.css`
- Test: `web/src/pages/profile/ProfilePage.test.tsx`, `web/src/pages/projects/ProjectsPage.test.tsx`, `web/src/pages/projects/CreateProjectPage.test.tsx`

**Interface:** `OwnerProfileHeaderProps = { profile: Profile; roles: CatalogItem[]; activeMode: 'profile' | 'project'; photoUrl: string | null; projectEditAllowed?: boolean }`. The component renders owner identity, Favorites link, and `/profile` ↔ `/projects` navigation; it performs no fetch or mutation. The optional edit flag keeps blocked project cards non-editable in the UI, matching the current lifecycle behavior.

- [x] Add `ProfilePage.test.tsx` and `ProjectsPage.test.tsx` tests `shares owner identity and profile/project links` and `hides owner actions outside owner view`; assert edit/status controls are owner-only.
- [x] Assert profile actions include edit, Favorites, and project navigation but omit the obsolete active-sessions action; keep the existing `/sessions` route and session behavior unchanged. The missing “Что означают роли?” control is already asserted in `profile-and-catalog-pages.test.tsx`; retain that test and skip duplicate code changes if it passes.
- [x] Add `ProjectsPage.test.tsx` test `renders project fields under clear labels`; assert title, description, sought roles, required skills, work format, commitment, visibility, and recruitment state, plus profile return/edit links.
- [x] Add `CreateProjectPage.test.tsx` test `selects multiple sought roles in an accordion` and assert the save action has spacing after the final field at compact widths.
- [x] Add lifecycle tests `publishes a completed new project` and `preserves closed state while editing`; assert distinct activate/deactivate card-visibility controls.
- [x] Run `npm test -- src/pages/profile/ProfilePage.test.tsx src/pages/projects/ProjectsPage.test.tsx src/pages/projects/CreateProjectPage.test.tsx` from `frontend/web/`; new assertions must fail before implementation.
- [x] Implement the presentational header with the declared props and restyle project content/actions to match the captured owner-profile structure.
- [x] Rerun the same tests and `npm run build` from `frontend/web/`; verify both owner pages at 1440×1024, 768×1024, and 390×844.
- [x] From `frontend/`, stage only this task's files and commit as `feat(web): unify owner profile views`.

**Acceptance:** The owner can move between personal and project views, understand project requirements and lifecycle, edit the project, and see consistent identity/actions. No backend lifecycle rule or owner authorization changes.

**Rollback:** Revert only Phase C if profile/project navigation, visibility, or recruitment semantics regress.
