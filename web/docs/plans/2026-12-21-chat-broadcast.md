# Chat Broadcast Implementation Plan

> **For agentic workers:** Implement the tasks in order and track the checkboxes.

**Goal:** Bring the web chat broadcast flows into parity with the mobile client.

**Architecture:** Add the documented online broadcast contract to the chat service, then consume it from an authenticated web session provider. Add the separate project-recipient flow using existing authorized conversation endpoints.

**Tech Stack:** Fastify, WebSocket, React, TypeScript, Vitest, existing web styles and i18n.

**Spec:** [Mobile online broadcast](../../../ios/docs/online-broadcast.md) and `ios/shared/src/commonMain/kotlin/com/example/projectmatchmaker/ChatsScreen.kt`.

## Global Constraints

- Preserve unrelated changes in both repositories.
- Online broadcasts reach other connected, verified accounts only. Tokens travel in the first WebSocket frame.
- Keep project messages within authorized existing conversations. Limit text to 4000 characters.
- Keep online messages in memory for the current login, capped at 200. Follow the mobile reconnect and retry behavior.

## Review Focus

- Multiple connections for one account count once.
- Revoked sessions cannot send or receive.
- Retried sends do not duplicate delivery.
- Offline recipients receive no history.
- Partial project delivery can be retried safely.

---

### Task 1: Chat service online broadcast

**Files:** `backend/chat-service/src/backend-client.ts`, `src/server.ts`, `src/broadcast.ts`, `tests/broadcast.test.ts`

- [x] Validate the current user through the core API and implement authenticated presence and delivery.
- [x] Test fan-out, authorization, idempotency, rate limits and disconnected clients.

### Task 2: Web integration

**Files:** `src/shared/lib/api/`, `src/app/`, `src/pages/chats/`, `src/pages/broadcast/`, `src/styles/global.css`, `src/shared/i18n/`

- [x] Add the online connection and send contract with session cleanup and deduplication.
- [x] Add responsive online and project-recipient screens and localized copy.
- [x] Test the flows, build the web client and run chat-service checks.

### Recovery

Changes are additive. Revert only these feature files and edits if needed, preserving existing work. No database migration is required. Rebuild and restart the chat service to enable the contract.
