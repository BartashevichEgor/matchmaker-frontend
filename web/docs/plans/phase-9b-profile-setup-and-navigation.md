# Web Phase 9B — Profile Setup and Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` after Phase 9A is complete. Follow the approved checklist task-by-task and stage only files listed by the active task.

**Goal:** Make profile setup publish automatically, make uploaded profile photos look natural, and simplify the profile actions.

**Architecture:** Keep the existing profile API and upload/delete lifecycle. Add a local square crop step before upload, then use the existing image upload endpoint. A completed profile sends `visibility=published`; draft/published UI is removed.

**Tech Stack:** React, TypeScript, browser image APIs, existing profile-photo API, Vitest, Testing Library.

**Spec:** `frontend/web/docs/plans/phase-9-user-workflow-ux.md`, user requirements recorded 2026-12-03, and `frontend/web/src/pages/profile/CreateProfilePage.tsx`.

## Global Constraints

- Modify only `frontend/web/`; do not touch iOS.
- Keep current image type/size validation and profile-photo API authorization.
- Crop locally before upload; do not upload an unconfirmed selection or expose image contents in logs.
- Preserve the existing photo if the user cancels crop or a replacement upload fails.
- A complete profile save is published; remove the user-facing draft/published/hidden selector.
- Keep `/sessions` and its route; remove only the redundant button from the profile page.
- Use existing red/cream/ink tokens and responsive styles.

## Review Focus

- Wide and tall source photos both crop into a square without stretching; EXIF orientation is respected.
- Canceling crop leaves the current photo intact; replacement failure also retains the previous photo.
- A completed save submits `visibility: "published"` and the draft/published control no longer renders.
- “Мой проект” sits next to “Редактировать профиль”, with red fill and cream text; it navigates to `/projects`.
- The profile page no longer shows “Активные сессии”; other session-management routes remain available.

---

### Task 1: Add crop-before-upload flow

**Files:**
- Create: `frontend/web/src/features/profile-photo/ui/ProfilePhotoCropper.tsx`
- Create: `frontend/web/src/features/profile-photo/ui/ProfilePhotoCropper.test.tsx`
- Modify: `frontend/web/src/pages/profile/CreateProfilePage.tsx`
- Modify: `frontend/web/src/pages/profile-and-catalog-pages.test.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: validated JPEG/PNG/WebP `File` and existing `uploadProfilePhoto(file)`.
- Produces: `type CropSelection = { x: number; y: number; size: number }` in oriented source-image pixels; `cropProfilePhoto(file: File, selection: CropSelection): Promise<File>` returns an oriented square JPEG (512×512 unless size fallback is required) no larger than 512 KiB; `ProfilePhotoCropper({ file: File; name: string; onCancel(): void; onConfirm(file: File): void })` confirms the output, and cancel returns no replacement.

- [ ] Add cropper tests using deterministic image/canvas mocks asserting landscape and portrait inputs produce a square crop without distortion; zoom and pan stay within image bounds; cancel never calls upload; default confirm creates a 512×512 JPEG and any compression fallback stays square and at most 512×512/512 KiB; malformed files, files over 5 MiB, or decoded images over 20 million pixels show an error; failed replacement leaves the previous avatar visible. Verify real EXIF orientation and circular rendering in the Phase 9 browser acceptance.
- [ ] Run the crop and profile-photo tests and confirm they fail before implementation.
- [ ] Implement a square crop viewport with pointer repositioning and bounded zoom; reject source files over 5 MiB and decoded images over 20 million pixels; apply EXIF orientation once, then export JPEG through canvas. Try quality 0.85, 0.80, 0.75, 0.70 at 512×512; if still over 512 KiB, scale both dimensions down by 10% per attempt, never below 128×128. If 128×128 at quality 0.70 still exceeds the backend's 512 KiB limit, show a recoverable error and do not upload.
- [ ] Connect confirm to the existing upload API; only update the displayed photo after the upload and reload succeed. Keep replace/remove controls and announce status/errors accessibly.
- [ ] Run `npm test -- --run src/features/profile-photo/ui/ProfilePhotoCropper.test.tsx src/pages/profile-and-catalog-pages.test.tsx` and `npm run build`; expect crop dimensions, EXIF orientation, cancellation and replacement behavior to pass.
- [ ] Commit only the Task 1 web files as `feat(web): crop profile photos before upload`; do not stage unrelated working-tree changes.

### Task 2: Publish completed profiles and simplify the profile action row

**Files:**
- Modify: `frontend/web/src/pages/profile/CreateProfilePage.tsx`
- Modify: `frontend/web/src/pages/profile/ProfilePage.tsx`
- Test: `frontend/web/src/pages/profile/ProfilePage.test.tsx`
- Test: `frontend/web/src/pages/profile-and-catalog-pages.test.tsx`
- Modify: `frontend/web/src/styles/global.css`

**Interfaces:**
- Consumes: current `updateProfile(ProfileInput)` API and `GET /projects/mine`/`/projects` navigation.
- Produces: save of a completed profile with `visibility: "published"`; profile action links styled as one responsive row.

- [ ] Add profile tests asserting save sends `visibility="published"`; role-help text and visibility selector are absent; “Мой проект” sits in the same responsive action row with the red/cream variant; and the active-sessions action is absent while its route remains registered.
- [ ] Run profile tests and confirm the new behavior fails against the current form.
- [ ] Remove the nonfunctional “Что означают роли?” text and the visibility state/select; always save a completed profile as published.
- [ ] Place “Редактировать профиль” and red-filled “Мой проект” links in one accessible responsive action row; remove “Активные сессии” from this card without deleting the session route.
- [ ] Run profile tests, full `npm test`, and `npm run build`; expect all checks to pass.
- [ ] Commit only the Task 2 web files as `feat(web): streamline profile setup and actions`; do not stage unrelated working-tree changes.

## Exit Criteria

- Users can crop/preview/confirm a photo before upload and see a circular, non-stretched preview.
- Completed profiles are published without a visibility decision.
- Profile navigation exposes edit and project actions clearly and removes the two unwanted controls.

## Rollback

If canvas export or browser support fails, retain the existing upload API and restore the original unmodified-file upload behind the same preview control. Do not change backend photo validation or delete a prior photo on a failed replacement.
