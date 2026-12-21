package com.example.projectmatchmaker

import kotlin.test.*

class ChatNavigationTest {
    @Test fun consumedMatchDoesNotReopenAfterReturningToListOrRefreshing() {
        val request = MatchChatRequest(42)
        assertTrue(request.complete(42))
        repeat(3) { request.update(42); assertNull(request.pendingId) }
        assertFalse(request.complete(42))
    }

    @Test fun failedOpeningKeepsItsTargetForRetry() {
        val request = MatchChatRequest(42)
        request.update(42)
        assertEquals(42, request.pendingId)
        assertTrue(request.complete(42))
    }

    @Test fun staleResultCannotConsumeAnotherMatchRequest() {
        val request = MatchChatRequest(42)
        request.update(77)
        assertFalse(request.complete(42))
        assertEquals(77, request.pendingId)
        assertTrue(request.complete(77))
    }

    @Test fun explicitNewNavigationCanOpenTheSameMatchAgain() {
        val request = MatchChatRequest(42)
        request.complete(42)
        request.update(null)
        request.update(42)
        assertEquals(42, request.pendingId)
    }

    @Test fun cancellingPendingNavigationDoesNotReappearOnRefresh() {
        val request = MatchChatRequest(42)
        request.update(null)
        assertNull(request.pendingId)
        assertFalse(request.complete(42))
    }
}
