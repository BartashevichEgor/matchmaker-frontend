# Web UX Phase G1 — Authentication Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep the phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make registration verification, password-reset continuation, and the root route understandable while preserving auth/session security.

**Architecture:** Use existing AuthContext and router state; do not change backend reset responses. Keep account-existence responses generic and keep email/code out of the URL.

**Tech Stack:** React 18, TypeScript, React Router, Vitest, Testing Library.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), `web/src/app/providers/AuthProvider.tsx`, `web/src/shared/lib/auth/auth-types.ts`.

## Global Constraints

- Work in `web/` only; preserve auth/session APIs and security behavior.
- Syntactically invalid email receives local validation; syntactically valid reset requests receive generic success regardless of account existence.
- Never put email, reset code, access token, or verification token in a URL. Keep the product's email-confirmation flow code-only; do not consume confirmation tokens from query strings or URL fragments.
- Pass registration email/mode through in-memory router state. If the user opens or refreshes `/verify-email` without that state, provide a clear email field so they can continue without re-registering.
- Use the existing two registration intents (`developer` / `project`) with neither selected by default; disable registration until the user explicitly picks one. Keep the intent values and API contract unchanged.
- Preserve 404 and onboarding behavior.

## Review Focus

- Invalid email gets local feedback without making a request.
- Valid known and unknown addresses receive indistinguishable success UI.
- Code entry is reachable from reset success without query-string data.
- Registration email is carried to confirmation without URL data; direct/refresh entry offers manual email input and only code confirmation.
- Query/hash verification tokens do not trigger a second confirmation path.
- No registration intent is silently preselected; submitting becomes available only after choosing one of the two intents.
- Auth initialization does not briefly route a signed-in user as anonymous.
- Known and unknown valid-email reset requests remain indistinguishable.

---

### Task G1: Make auth continuation clear

**Files:**

- Modify: `web/src/pages/forgot-password/ForgotPasswordPage.tsx`
- Modify: `web/src/pages/reset-password/ResetPasswordPage.tsx` only if needed for safe in-memory/router-state email continuation
- Modify: `web/src/pages/home/HomePage.tsx`
- Modify: `web/src/pages/register/RegisterPage.tsx`
- Modify: `web/src/pages/verify-email/VerifyEmailPage.tsx`
- Modify: `web/src/features/auth/ui/AuthForm.tsx`
- Create: `web/src/pages/reset-password/ResetPasswordPage.test.tsx`
- Create: `web/src/pages/verify-email/VerifyEmailPage.test.tsx`
- Test: `web/src/pages/auth-pages.test.tsx`, `web/src/pages/home/HomePage.test.tsx`, `web/src/app/router.test.tsx`

**Interfaces:** Use existing `AuthContext.requestPasswordReset(email)` and `ResetPasswordInput`. Keep all route paths and backend request/response formats unchanged.

- [ ] Add `auth-pages.test.tsx` test `validates reset email before calling the API`; assert malformed email does not call `requestPasswordReset`.
- [ ] Add reset test `shows generic confirmation and code-entry action for a valid request`; assert email/code are absent from the URL and known/unknown valid addresses share the same success UI.
- [ ] Add verification tests that registration navigates with email/mode in router state (not query/hash), code verification is the only confirmation UI, URL tokens are not consumed, and direct/refresh entry asks for email instead of silently blocking.
- [ ] Add registration tests asserting neither intent is preselected, both choices are available, and submit remains disabled until one is selected.
- [ ] Add `ResetPasswordPage.test.tsx` test `accepts email from route state and direct entry`; assert the code form works with safe in-memory/router state and with manually entered email.
- [ ] Add Home/router tests `routes anonymous root to login after auth initialization` and `routes authenticated root to feed`; assert onboarding guard and 404 remain unchanged.
- [ ] Run `npm test -- src/pages/auth-pages.test.tsx src/pages/verify-email/VerifyEmailPage.test.tsx src/pages/reset-password/ResetPasswordPage.test.tsx src/pages/home/HomePage.test.tsx src/app/router.test.tsx` from `frontend/web/`; new regression assertions must fail before implementation.
- [ ] Implement verification state handoff/fallback, reset continuation, and root routing; do not reveal account existence or place personal data/tokens in URLs. Keep API payloads and backend routes unchanged.
- [ ] Rerun the same tests and `npm run build` from `frontend/web/`; manually verify reset and root-route behavior locally.
- [ ] From `frontend/`, stage only this task's files and commit as `feat(web): clarify auth entry and notices`.

**Acceptance:** Registration requires an explicit choice between the two existing intents, reaches code verification without putting email or tokens in the URL, and direct/refresh entry can proceed by entering email; reset requests continue to code entry without URL secrets and remain non-enumerating; root routing waits for auth initialization; 404 and onboarding remain unchanged.

**Rollback:** Revert only Phase G1 if auth routing or reset privacy regresses.
