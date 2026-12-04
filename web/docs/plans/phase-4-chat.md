# Web Phase 4 — Authorized chat implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add web chat history, real-time messages and unread state using the separate backend chat service and FastAPI match authorization.

**Architecture:** The web opens chat only from an existing authorized match. REST loads conversation/history; WebSocket sends the access token in the first JSON message, never in the URL. The web client does not make authorization decisions locally.

**Tech Stack:** React, TypeScript, WebSocket, fetch, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-14-matchmaker-mvp.md`; backend contract: `backend/docs/plans/phase-4-chat.md`.

## Global Constraints

- Do not put access tokens in WebSocket URLs, route params or logs.
- Use `GET /chat/conversations`, message history, send and read endpoints exactly as documented.
- WebSocket first event is `authenticate`; send uses `client_message_id` for retries.
- Nonparticipants receive a safe forbidden state and cannot render or send messages.
- Message history uses cursor pagination; unread counts come from the service.

## Review Focus

- Unauthorized match route never opens a socket.
- Reconnect and send-after-expiry are handled without leaking backend details.
- Duplicate send retry renders one message and one acknowledgement.
- Empty/history/loading/error states are accessible and recoverable.
- Read events clear only the current user’s unread state.

---

### Task 1: Implement typed chat REST/WebSocket client

**Files:**
- Create: `frontend/web/src/shared/lib/api/chat-client.ts`
- Test: `frontend/web/src/app/router.test.tsx`

**Interfaces:**
- Consumes: Backend Phase 4 REST and WebSocket payloads.
- Produces: `listConversations`, `listMessages`, `sendMessage`, `markRead`, `connectChatSocket`.

- [x] Step 1: Add tests for conversation/history/read DTOs, error mapping and token refresh.
- [x] Step 2: Implement REST requests with bearer access token and cursor/limit handling.
- [x] Step 3: Implement WebSocket authentication as first JSON message `{type:"authenticate",access_token,match_id}`.
- [x] Step 4: Implement send/read events, `client_message_id`, acknowledgements, duplicate acknowledgements and safe error codes.
- [x] Step 5: Close and recreate the socket on authorization expiry or reconnect.
- [x] Step 6: Run focused client tests and production build.

### Task 2: Implement chat page and route

**Files:**
- Create: `frontend/web/src/pages/chat/ChatPage.tsx`
- Modify: `frontend/web/src/app/router.tsx`
- Modify: `frontend/web/src/pages/matches/MatchesPage.tsx`
- Test: `frontend/web/src/app/router.test.tsx`

**Interfaces:**
- Consumes: Task 1 client and Web Phase 3 match route.
- Produces: `/chat/:matchId` screen with history, send, reconnect and unread behavior.

- [x] Step 1: Add tests for authorized match gating, forbidden match, history, send acknowledgement and retry.
- [x] Step 2: Load conversation/history using cursor pagination and render server unread count.
- [x] Step 3: Open socket only after REST confirms match access; never include access token in the URL.
- [x] Step 4: Render sends as pending and resolve them from server acknowledgements; retry with the same client ID after reconnect.
- [x] Step 5: Mark read when messages are visible and expose retry/reconnect controls.
- [x] Step 6: Run focused UI tests and production build.

### Task 3: Verify chat handoff

**Files:**
- Modify: `frontend/web/README.md`
- Test: `frontend/web/src/app/router.test.tsx`

**Interfaces:**
- Consumes: Backend Phase 4 protocol and Web Phase 3 matches.
- Produces: web chat acceptance evidence for Phase 5.

- [x] Step 1: Verify matched users can load history, send, receive and mark read.
- [x] Step 2: Verify outsiders receive `403`/forbidden and cannot connect.
- [x] Step 3: Verify reconnect reauthenticates and resumes message exchange.
- [x] Step 4: Verify duplicate `client_message_id` does not duplicate messages.
- [ ] Step 5: Document chat environment URL and send results to backend/iOS owners; commit `docs: hand off web chat`.

Local acceptance was run against Docker Compose with disposable users and two independent browser sessions. Both participants loaded history, exchanged messages live, and observed read state; restarting the chat container caused both clients to reconnect and authenticate before messages worked again. A valid outsider token received REST `403` and WebSocket `forbidden`. REST mark-read initially returned `400` because the client sent an empty JSON request; the client now sends `{}` and the endpoint returns `200`. The standalone chat-service E2E test remains skipped unless its isolated database URLs are configured; the live local acceptance above exercised the same API and WebSocket flow.

## Exit Criteria

- Web users can chat only through authorized matches.
- REST and WebSocket flows use the exact backend protocol.
- Tokens never appear in URLs or logs.

## Handoff

Web Phase 5 consumes this chat page/client and removes remaining mock paths. Backend receives protocol test evidence.

## Rollback

Disable the chat route/client integration while keeping match pages available; do not create local messages or bypass authorization.
