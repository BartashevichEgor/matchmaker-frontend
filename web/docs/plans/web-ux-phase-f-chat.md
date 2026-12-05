# Web UX Phase F — Chat Inbox Implementation Plan

> **Execution:** Follow this phase plan task-by-task and use its review gates. Keep the phase in its own commit. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give authenticated users a clear inbox and conversation view while preserving the existing REST/WebSocket security and delivery behavior.

**Architecture:** Build the inbox on the existing `listConversations()` client and keep `/chat/:matchId` as the conversation route. Add the Chats nav item/icon with its destination in this phase; align bubbles using authenticated sender IDs.

**Tech Stack:** React 18, TypeScript, React Router, WebSocket, Vitest, Testing Library.

**Spec:** [UX remediation roadmap](./web-frontend-ux-remediation.md), [Figma frame inventory](../reports/web-ux-figma-audit/figma-frame-inventory.md), `web/src/shared/lib/api/chat-client.ts`.

## Global Constraints

- Work only in `web/`; keep backend/chat-service contracts and authorization unchanged.
- Never place access tokens in WebSocket URLs, routes, or logs; keep message bodies rendered as text.
- Keep Notifications and Favorites in navigation; add Chats without replacing them.
- Preserve reconnect, retry, send/receive, read receipt, and delivery-state behavior.

## Review Focus

- Empty/error/loading inbox states must provide a clear next action or retry.
- A conversation item must preserve project/person context and unread count.
- Only messages whose `sender_user_id` equals the authenticated user ID align right.
- Offline, retry, and send-failure states remain actionable; passive connected/zero-unread labels are removed.
- Unauthorized chats remain inaccessible through both inbox and direct conversation routes.

---

### Task F1: Add the authenticated conversation inbox

**Files:**

- Create: `web/src/pages/chats/ChatsPage.tsx`
- Create: `web/src/pages/chats/ChatsPage.test.tsx`
- Modify: `web/src/app/router.tsx`
- Modify: `web/src/layouts/AppLayout/AppLayout.tsx` (Chats nav item and inline icon)
- Modify: `web/src/styles/global.css`
- Modify: `web/vite.config.ts` and `frontend/nginx.conf` (reserve only chat-service API/WebSocket paths; keep `/chats` and `/chat/:matchId` on the SPA)
- Test: `web/src/app/router.test.tsx`, `web/src/layouts/AppLayout/AppLayout.test.tsx`, `web/src/shared/lib/api/chat-client.test.ts`

**Interfaces:** Use `listConversations(signal?: AbortSignal)` from `web/src/shared/lib/api/chat-client.ts`. Inbox route is authenticated `/chats`; link to existing `/chat/:matchId` threads. Do not change chat client wire types.

- [x] Add router/nav tests `protects the chats inbox` and `adds Chats without removing existing navigation`; assert anonymous redirect, authenticated route, accessible name/active state, Notifications, and Favorites.
- [x] Add `ChatsPage.test.tsx` tests `shows loading, empty, and retry states`, `shows conversation context and unread count`, and `searches only inbox conversations`; assert no catalog API call.
- [x] Run `npm test -- src/pages/chats/ChatsPage.test.tsx src/shared/lib/api/chat-client.test.ts src/app/router.test.tsx src/layouts/AppLayout/AppLayout.test.tsx` from `frontend/web/`; the new inbox and navigation assertions failed before implementation.
- [x] Implement the protected inbox using `listConversations()`, register `/chats`, and add the Chats navigation icon/link.
- [x] Restrict Vite and Nginx chat-service proxy matching to `/chat/ws` and `/chat/conversations…`, so direct loads and refreshes of `/chats` and `/chat/:matchId` reach the SPA.
- [x] Rerun the same tests and `npm run build` from `frontend/web/`; manually verify inbox loading, search, navigation, and responsive layout at 1440×1024, 768×1024, and 390×844.
- [x] From `frontend/`, stage only Task F1 files and commit as `feat(web): add chat inbox`.

**Acceptance:** An authenticated user can navigate to `/chats`, search only inbox conversations, and open a conversation while Notifications and Favorites remain available.

**Rollback:** Revert only Task F1 if inbox routing or navigation regresses; preserve the existing direct conversation route.

### Task F2: Clarify conversation messages and connection states

**Files:**

- Modify: `web/src/pages/chat/ChatPage.tsx`
- Modify: `web/src/styles/global.css`
- Test: `web/src/pages/chat/ChatPage.test.tsx`, `web/src/shared/lib/api/chat-client.test.ts`

**Interfaces:** Preserve `/chat/:matchId`, `ChatMessage.sender_user_id`, and current REST/WebSocket request and response types. Compare sender IDs to the authenticated user ID; do not derive direction from display names or body content.

- [x] Add `ChatPage.test.tsx` test `aligns messages by authenticated sender ID`; assert current-user messages right and counterpart messages left regardless of display name/body.
- [x] Add test `keeps direct conversation access authorized` for an unauthorized response.
- [x] Add test `hides passive connected labels but keeps recovery actions`; assert the normal connected state omits “Чат по мэтчу”, “Подключено”, and “Непрочитанных 0”, while disconnected/retry/failure/delivery actions remain.
- [x] Run `npm test -- src/pages/chat/ChatPage.test.tsx src/shared/lib/api/chat-client.test.ts` from `frontend/web/`; new assertions for the confirmed gaps failed before implementation.
- [x] Align message bubbles using authenticated sender ID and remove only passive connected labels; retain message text rendering, history, send/receive, read receipts, retry, reconnect, and delivery states.
- [x] Rerun the same tests and `npm run build` from `frontend/web/`; manually verified both message directions, sending, reconnect/retry, and responsive layout at 1440×1024, 768×1024, and 390×844.
- [x] Review browser route/network state to confirm the access token appears in neither route nor WebSocket URL; no token was recorded in screenshots or logs.
- [x] From `frontend/`, stage only Task F2 files and commit as `fix(web): clarify chat conversation states`.

**Acceptance:** Participants recognize message direction and actionable connection/delivery state; direct chat access and token handling remain secure.

**Rollback:** Revert only Task F2 if message direction, authorization, or recovery behavior regresses.
