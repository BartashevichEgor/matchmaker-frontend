# Web UX Remediation — Phase 0 Acceptance Report

**Status:** Complete for captured Figma evidence and public local routes. This report does not claim full Figma frame coverage or authenticated workflow acceptance.

**Date:** 2026-12-05

**Scope:** Read-only comparison of the existing web client, public route screenshots, and already captured Figma inventory. No Figma frames were reopened and no app source was changed.

## Evidence boundary

- Page 1 retains its 60-name auth inventory; some sibling states are still unverified as identified in [the frame inventory](./figma-frame-inventory.md).
- Page 2's 10 UI Kit sections were previously opened. Sections 06–10 are blank or nearly blank. The two Black Bean values remain unresolved.
- Page 3 remains a lower-bound inventory of at least 243 surfaced labels. Its exact frame count and full sibling coverage are unknown. Unverified states do not add implementation requirements.
- The existing inventory contains the observations used by the remediation plan. This phase did not revisit Figma.

## Local browser baseline

- Standalone web started with `npm run dev -- --host 127.0.0.1 --port 5173` from `frontend/web/`.
- Baseline was captured without signing in, entering email codes, or using account data.
- Public routes captured at 1440×1024, 768×1024, and 390×844: `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, and an unmatched route for 404 behavior.
- Browser console: 0 errors and 0 warnings. One informational React DevTools message only.
- Horizontal overflow check: `scrollWidth` equaled the viewport width on every captured route/viewport.
- On `/register` at 390×844, document height is 943 px; scrolling 99 px reaches the submit button. The form is scrollable, but its lower fields/actions do not fit in the initial viewport.
- Protected routes were not captured because no authenticated test session was used. Phase H owns those local workflow screenshots and checks.

Screenshots were captured into `output/playwright/` using the Playwright CLI, then copied into this report's `screenshots/` directory for review and phase evidence.

| Route | Desktop 1440×1024 | Tablet 768×1024 | Mobile 390×844 |
| --- | --- | --- | --- |
| `/` | [PNG](./screenshots/phase0-home-1440x1024.png) | [PNG](./screenshots/phase0-home-768x1024.png) | [PNG](./screenshots/phase0-home-390x844.png) |
| `/login` | [PNG](./screenshots/phase0-login-1440x1024.png) | [PNG](./screenshots/phase0-login-768x1024.png) | [PNG](./screenshots/phase0-login-390x844.png) |
| `/register` | [PNG](./screenshots/phase0-register-1440x1024.png) | [PNG](./screenshots/phase0-register-768x1024.png) | [PNG](./screenshots/phase0-register-390x844.png), [scrolled to submit](./screenshots/phase0-register-390x844-bottom.png) |
| `/verify-email` | [PNG](./screenshots/phase0-verify-email-1440x1024.png) | [PNG](./screenshots/phase0-verify-email-768x1024.png) | [PNG](./screenshots/phase0-verify-email-390x844.png) |
| `/forgot-password` | [PNG](./screenshots/phase0-forgot-password-1440x1024.png) | [PNG](./screenshots/phase0-forgot-password-768x1024.png) | [PNG](./screenshots/phase0-forgot-password-390x844.png) |
| `/reset-password` | [PNG](./screenshots/phase0-reset-password-1440x1024.png) | [PNG](./screenshots/phase0-reset-password-768x1024.png) | [PNG](./screenshots/phase0-reset-password-390x844.png) |
| 404 | [PNG](./screenshots/phase0-not-found-1440x1024.png) | [PNG](./screenshots/phase0-not-found-768x1024.png) | [PNG](./screenshots/phase0-not-found-390x844.png) |

## Current web findings mapped to phases

| Finding confirmed in current web | Minimal planned response | Phase |
| --- | --- | --- |
| Public `/` always shows the generic hero, regardless of auth state. No matching home screen exists in the captured Figma pages. | Route initialized anonymous users to login and authenticated users to the catalog without bypassing auth/onboarding guards. Treat as product behavior, not Figma parity. | G1 |
| `/register` defaults to developer intent and uses copy that differs from the captured role-intent frames. The captured newer flow has a no-choice state with disabled submit and two explicit choices. | Use the newer two-intent flow, leave both choices unselected initially, and enable submission only after an explicit choice; preserve intent values/backend contract. | G1 |
| Registration places email and mode in the `/verify-email` query string. Verification also reads email/token from URL query/hash and can invoke link confirmation; direct entry has no email field. | Pass non-secret handoff data in router state, add an email fallback for direct/refresh entry, and keep the web confirmation flow code-only. Do not change backend endpoints or request formats. | G1 |
| Reset request shows the generic anti-enumeration notice but gives no direct next action to enter a code. | Keep valid-address responses indistinguishable; add a clear route-state continuation to code entry without putting email/code in the URL. | G1 |
| The only web UI that calls `POST /matches/{id}/join` is the “Принять участие” button in `web/src/pages/matches/MatchesPage.tsx`; `web/src/pages/card-detail/ProjectCardDetailPage.tsx` has no alternate join control. | Keep the endpoint in `web/src/shared/lib/api/matching-api.ts` and preserve backend authorization. Remove the confusing matches-card CTA as requested, but document that membership currently has no web entry point; do not claim web membership completion or invent a replacement action without product direction. | E / H |
| Mobile registration exceeds the initial viewport by 99 px, although the submit action is reachable after scrolling. | Verify all onboarding/auth fields remain reachable around sticky actions and preserve normal scrolling. | B / G1 / H |
| Current color values and page background differ from the captured UI Kit; Black Bean reference values conflict. | Apply only evidence-backed semantic token corrections; leave the conflicting token unresolved until existing captured screen evidence identifies its role. | A |
| Profile, project, catalog, Favorites, matches, chat, and Notifications are protected or need local workflow data. | Compare against the previously captured Figma inventory in their owning phase; perform authenticated screenshots and workflow checks in Phase H. | B–G / H |
| No Notifications screen was found in the three captured Figma pages. | Keep the current Notifications route and behavior; treat copy cleanup as a product request, not a Figma requirement. | G2 |
| Mailing frames have inconsistent fixture data and mailing is explicitly out of scope. | Do not implement mailing. | Excluded |

## Plan reconciliation

The Phase G1 subplan now includes `RegisterPage`, `VerifyEmailPage`, and the intent-choice UI. It adopts the captured no-choice registration state: neither intent starts selected, and submit stays disabled until the user chooses. Verification must cover router-state handoff, missing/refresh state, manual email entry, and the absence of query/hash token confirmation UI. The shared `PLAN.md` now consistently requires code-only verification emails and distinguishes legacy backend link compatibility from the web flow; the Phase H Mailpit check will catch backend-template drift, with any required backend code change handled separately. Plan headers now refer only to the available Writing Plans workflow and no longer require unavailable `superpowers` skills. These are documentation changes only; implementation remains for later phases.

## Phase 0 verification

- [x] Reconciled all existing grouped frame families to the known web route, scope, and owning phase where applicable.
- [x] Marked the coverage boundary and unverified Page 3 siblings without reopening Figma or guessing a frame count.
- [x] Captured all locally accessible public routes at the three target viewport sizes; protected routes deferred to Phase H.
- [x] Checked screenshot links and required plan/source paths.
- [x] Left app source unchanged. Updated Phase 0/G1 planning notes to reflect the confirmed URL-data gap and code-only email requirement. Added ignore rules for generated `.playwright-cli/` and `output/playwright/` artifacts; the original `.playwright-cli/` files were preserved.

**Not checked in Phase 0:** authenticated registration/API flows, profile/catalog/match/chat/notification screens, and backend integration. These require disposable local accounts/data and belong to Phase H.
