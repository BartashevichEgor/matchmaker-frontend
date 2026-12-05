# Web UX Remediation — Acceptance Report

**Status:** Phase 0 evidence audit and Phase H local workflow acceptance are documented. The captured Figma inventory remains a lower-bound record, not a claim of complete frame coverage.

**Date:** 2026-12-06

**Scope:** Captured Figma inventory, public route baseline, and authenticated local web workflow acceptance. No Figma frames were reopened. Phase H implementation fixes are committed separately; this report records their verification.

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

## Phase H — Cross-phase acceptance

**Environment:** Windows local development workspace; web app served by the isolated Docker Compose project `matchmaker-acceptance` at `http://localhost:8080`; PostgreSQL, Redis, API, chat service, and Mailpit were healthy during acceptance. The pre-existing user Docker stack was not stopped or modified. Docker stack was left running for follow-up testing.

**Build and test results:**

- `npm test` — passed: 34 test files, 233 tests.
- `npm run build` — passed: TypeScript build and Vite production build.
- Production Docker frontend — rebuilt after the two Phase H fixes and reported healthy.
- Browser console at the end of the workflow matrix had no errors before rapid route probing. Rapid hard navigation later exceeded the local API refresh limit; see “Test-environment side effect” below.

**Manual workflow results:**

- **Registration and verification — pass.** Two synthetic local accounts were registered with explicit account intent. Verification messages in Mailpit contained a six-digit code and no confirmation link; verification, sign-in, and onboarding completed. An intentionally invalid registration and invalid code produced expected API validation errors during manual exploration.
- **Password reset — pass.** Known and unknown addresses received the same anti-enumeration response. The known local account received a code in Mailpit, completed reset, saw the success state, and signed in with the replacement password. Secrets and codes are omitted here and from screenshots.
- **Profile and photo — pass.** Profile creation/edit, role and custom skill selection, circular crop preview, replacement, and deletion were exercised. The test profile photo was deleted after validating the flow.
- **Project profile — pass.** Project creation with a custom skill, owner profile ↔ project navigation, and activate/deactivate controls were exercised. Mobile lifecycle action remained fully reachable after the layout fix.
- **Catalog and Favorites — pass.** Single-card catalog behavior, lowercase custom-skill filtering with canonical suggestion, project filtering, like action, Favorites tabs, project detail navigation, and remove-from-favorites were exercised.
- **Match and chat — pass after fix.** Mutual like created a match, authorized owner/specialist accounts opened the conversation, sent messages in both directions, and confirmed persistence and left/right alignment. The inbox showed the conversation and unread state. An unrelated owner was denied direct access to the chat. Access token was not placed in the route URL.
- **Notifications — pass.** New-match notification showed project context and an open-chat action. Mark-read cleared the unread action/indicator.
- **Home, 404, and responsive behavior — pass.** Anonymous `/` routes to login (previously captured in Phase G1); authenticated `/` routes to `/feed`; 404 renders its recovery action. Thirty combinations of 10 authenticated/public routes and 3 viewport sizes (390×844, 768×1024, 1440×1024) reported no horizontal overflow. At 390×844 all six mobile navigation links measured 47 px high and stayed in one row. Keyboard Tab reached the Catalog link with a visible focus outline. Project status control was rechecked after the mobile padding fix with a 9 px gap above the fixed navigation.
- **Accessible names and sticky controls — pass for exercised states.** The accessible snapshot exposed names for all six mobile navigation links and key form/actions. Skill picker and project status reachability were manually checked at 390×844.

**Fixes made during Phase H:**

- Fixed same-origin chat API base resolution when Docker provides an empty `VITE_CHAT_API_URL`; nested `/chat/:id` had previously caused REST requests to resolve under the nested route and return the SPA document. Added a regression test in commit `60a2334`.
- Increased mobile page bottom spacing so the project lifecycle button no longer touches/overlaps fixed mobile navigation. Commit `93d8c0c`.
- These source changes were reviewed in two independent Ponytail Review + Security Best Practices passes each; both rounds were clean. No backend or iOS files changed.

**Test-environment side effect:** During an additional matrix that hard-reloaded 30 routes across three viewports, the local session-refresh endpoint returned HTTP 429 with `Retry-After: 300`. The backend’s local policy is 60 refresh requests per client IP per 300 seconds. This was triggered during repeated test navigation, not during the completed user workflows. The page showed “Слишком много запросов. Попробуйте позже.” and a retry action. Redis inspection showed the limiter key had an expiry; no rate-limit state was deleted or bypassed. After expiry, clicking the retry action restored the authenticated `/feed`; the follow-up browser check showed the app content with no new console errors. The isolated stack stayed healthy.

**Screenshots:** All Phase H images are synthetic local test data. The `before` status screenshot records the fixed overlap; the `fixed` screenshot records the post-fix state.

| Route/state | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Login | [1440×1024](./screenshots/phase-h-login-1440x1024.png) | [768×1024](./screenshots/phase-h-login-768x1024.png) | [390×844](./screenshots/phase-h-login-390x844.png) |
| Registration | [1440×1024](./screenshots/phase-h-register-1440x1024.png) | [768×1024](./screenshots/phase-h-register-768x1024.png) | [390×844](./screenshots/phase-h-register-390x844.png), [full form](./screenshots/phase-h-register-390x844-full.png) |
| Email verification and password reset forms | — | — | [verification code](./screenshots/phase-h-verify-email-390x844.png), [request reset code](./screenshots/phase-h-forgot-password-390x844.png), [enter reset code](./screenshots/phase-h-reset-password-390x844.png) |
| Project creation | [1440×1024](./screenshots/phase-h-project-create-1440x1024.png) | [768×1024](./screenshots/phase-h-project-create-768x1024.png) | [390×844](./screenshots/phase-h-project-create-390x844.png), [custom skill](./screenshots/phase-h/phase-h-project-form-custom-skill-390x844.png), [skill picker](./screenshots/phase-h-project-skillpicker-390x844.png) |
| Profile | [1440×1024](./screenshots/phase-h-profile-1440x1024.png), [photo cropper](./screenshots/phase-h-photo-cropper-1440x1024.png) | [768×1024](./screenshots/phase-h-profile-768x1024.png) | [390×844](./screenshots/phase-h-profile-390x844.png) |
| Project owner controls | — | — | [owner profile](./screenshots/phase-h-project-owner-390x844.png), [status before fix](./screenshots/phase-h-project-status-bottom-390x844.png), [status after fix](./screenshots/phase-h-project-status-bottom-390x844-fixed.png), [status at top](./screenshots/phase-h-project-status-top-390x844.png) |
| Catalog | [1440×1024](./screenshots/phase-h-catalog-developer-1440x1024.png) | [768×1024](./screenshots/phase-h-catalog-developer-768x1024.png) | [390×844](./screenshots/phase-h-catalog-developer-390x844.png) |
| Mutual match and matches | [mutual match](./screenshots/phase-h-mutual-match-1440x1024.png), [matches](./screenshots/phase-h-matches-1440x1024.png) | — | [matches](./screenshots/phase-h-matches-390x844.png) |
| Chat | [owner conversation](./screenshots/phase-h-chat-owner-1440x1024.png), [inbox](./screenshots/phase-h-chats-1440x1024.png) | — | [owner conversation](./screenshots/phase-h-chat-owner-390x844.png), [incoming before reply](./screenshots/phase-h-chat-specialist-before-reply-390x844.png), [both directions](./screenshots/phase-h-chat-both-directions-390x844.png), [inbox](./screenshots/phase-h-chats-390x844.png) |
| Favorites | [projects](./screenshots/phase-h-favorites-projects-1440x1024.png) | — | [projects](./screenshots/phase-h-favorites-projects-390x844.png) |
| Project detail | [1440×1024](./screenshots/phase-h-project-detail-1440x1024.png) | — | [390×844](./screenshots/phase-h-project-detail-390x844.png) |
| Notifications | [1440×1024](./screenshots/phase-h-notifications-1440x1024.png) | — | [390×844](./screenshots/phase-h-notifications-390x844.png) |
| 404 | — | — | [390×844](./screenshots/phase-h-404-390x844.png) |

**Unverified:** A full authenticated visual screenshot set for every route at every viewport was not captured; the 30-route matrix checked overflow, while screenshots above document the representative exercised states. Unseen Figma siblings remain unverified as stated in the evidence boundary. The independent user Docker stack was left untouched.

**Phase H acceptance:** The listed user workflows and recovery from the test-induced refresh limit passed. Per-route screenshots at every viewport and unseen Figma siblings remain out of coverage; do not interpret the Phase H visual evidence as complete Figma frame coverage.
