# Web UX Phase A — Icons and Tokens Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep the phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the existing web icon family and supported semantic color tokens with captured Figma evidence while preserving current navigation behavior.

**Architecture:** Update the existing inline SVGs and shared CSS tokens in place. Do not add an icon dependency or create a parallel component library. Chat navigation and its icon are owned by the chat phase because `/chats` does not exist yet.

**Tech Stack:** React 18, TypeScript, inline SVG, CSS, Vitest, Testing Library.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md).

## Global Constraints

- Keep Notifications and Favorites in the current navigation; do not remove or redesign either.
- Do not reopen Figma. Use only captured observations in the inventory; leave unsupported color decisions unchanged.
- Do not add dependencies. Keep visible labels and accessible names, and preserve visible keyboard focus.
- Keep responsive breakpoints and existing route/API behavior unchanged.

## Review Focus

- Icon-only controls must expose a stable accessible name and visible keyboard focus.
- Active, saved, and unsaved icon states must remain visually distinguishable.
- Notification and Favorites navigation links must remain present after shell changes.
- Token changes must not reduce text/control contrast or silently merge `#310E10` with `#320F11`.
- If a referenced Figma detail is unverified, leave the related token/icon behavior unchanged and record it.

---

### Task A1: Align current navigation, utility icons, and color tokens

**Files:**

- Modify: `web/src/layouts/AppLayout/AppLayout.tsx` (inline `SidebarIcon`)
- Modify: `web/src/pages/catalog/CatalogPage.tsx` (filter control)
- Modify: `web/src/features/discovery-cards/ui/DiscoveryCard.tsx` (bookmark/like/pass SVGs)
- Modify: `web/src/features/auth/ui/AuthForm.tsx` (password visibility SVGs)
- Modify: `web/src/shared/ui/Chevron.tsx`
- Modify: `web/src/styles/global.css`
- Test: `web/src/layouts/AppLayout/AppLayout.test.tsx`, `web/src/pages/catalog/CatalogPage.api.test.tsx`, `web/src/pages/auth-pages.test.tsx`
- Create/test: `web/src/shared/ui/Chevron.test.tsx`

**Interfaces:** Preserve `NAV_ITEMS` route and label behavior. `Chevron` keeps its current `{ open?: boolean; className?: string }` props and decorative `aria-hidden`/focus behavior. No public API changes.

- [ ] Add/update `AppLayout.test.tsx` test `keeps navigation destinations and marks the current page`; assert accessible names, active state, Notifications/Favorites presence, the existing notification bell, and the bookmark icon for Favorites.
- [ ] Add `Chevron.test.tsx` test `reflects open state while remaining decorative`; assert both `open` values and `aria-hidden`/focus behavior.
- [ ] Add/update `CatalogPage.api.test.tsx` test `labels bookmark and like/pass actions accessibly`; assert saved/unsaved labels and action names. Add/update `auth-pages.test.tsx` test `toggles password visibility with an accessible name`.
- [ ] Run `npm test -- src/layouts/AppLayout/AppLayout.test.tsx src/pages/catalog/CatalogPage.api.test.tsx src/pages/auth-pages.test.tsx src/shared/ui/Chevron.test.tsx` from `frontend/web/`; new assertions must fail before implementation.
- [ ] Update the listed SVGs to the captured icon family with a consistent stroke/size treatment; use the bookmark icon for Favorites and preserve the existing notification bell because the inspected Figma pages provide no notification icon reference. Retain labels, focus rings, and distinct active/filled states.
- [ ] Reconcile only color values supported by captured screen evidence; keep unresolved palette/style conflicts documented and unchanged. Check text and control contrast against the project’s existing accessibility criteria and report any unresolved pair before changing it.
- [ ] Rerun the same test command and `npm run build` from `frontend/web/`; compare the changed screens at 1440×1024, 768×1024, and 390×844 against Phase 0 local screenshots.
- [ ] From `frontend/`, stage only the files listed above and commit as `feat(web): align shared icons and tokens`.

**Acceptance:** The named controls match the captured icon family, accessible labels and keyboard focus work, responsive layout is preserved, and Notifications/Favorites remain in navigation.

**Rollback:** Revert this phase commit if icon clarity, contrast, focus visibility, or shared-shell layout regresses.
