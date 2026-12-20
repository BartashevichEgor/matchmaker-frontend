package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.ApiException
import com.example.projectmatchmaker.network.ChatApi
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.*
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class ChatApiTest {
    private val matchAccess = """{"id":42,"project_id":8,"candidate_id":3,"room_key":"match:42","created_at":"now","allowed":true,"project":{"id":8,"title":"TeamFlow","owner_id":9},"candidate":{"user_id":3,"display_name":"Alina"}}"""

    @Test fun matchOpensDirectlyEvenBeforeItAppearsInConversationList() = runBlocking {
        var requests = 0
        val api = ChatApi("http://localhost:8000", { "session" }, MockEngine { request ->
            requests++
            assertEquals(8000, request.url.port)
            assertEquals("/api/v1/matches/42/chat-access", request.url.encodedPath)
            assertEquals(HttpMethod.Get, request.method)
            assertEquals("Bearer session", request.headers[HttpHeaders.Authorization])
            respond(matchAccess, headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try {
            val chat = api.conversationForMatch(42)
            assertEquals("match:42", chat.id)
            assertEquals(42, chat.matchId)
            assertEquals("TeamFlow", chat.project.title)
            assertEquals(3, chat.candidate.userId)
            assertEquals(1, requests)
        } finally { api.close() }
    }

    @Test fun inaccessibleMatchDoesNotFallBackToSomeOtherConversation() = runBlocking {
        for (status in listOf(HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden, HttpStatusCode.NotFound)) {
            val api = ChatApi("http://localhost:8000", engine = MockEngine { respond("{}", status) })
            try {
                assertEquals(status.value, assertFailsWith<ApiException> { api.conversationForMatch(42) }.statusCode)
            } finally { api.close() }
        }
    }

    @Test fun mismatchedServerSummaryCannotOpenTheWrongChat() = runBlocking {
        for (body in listOf(matchAccess.replace("\"id\":42", "\"id\":77"), matchAccess.replace("\"user_id\":3", "\"user_id\":7"))) {
            val api = ChatApi("http://localhost:8000", engine = MockEngine {
                respond(body, headers = headersOf(HttpHeaders.ContentType, "application/json"))
            })
            try { assertFailsWith<IllegalStateException> { api.conversationForMatch(42) } } finally { api.close() }
        }
    }

    @Test fun invalidMatchIdDoesNotSendARequest() = runBlocking<Unit> {
        val api = ChatApi("http://localhost:8000", engine = MockEngine { error("No request expected") })
        try { assertFailsWith<IllegalArgumentException> { api.conversationForMatch(0) } } finally { api.close() }
    }

    @Test fun olderHistoryUsesOpaqueBackendCursor() = runBlocking {
        val api = ChatApi("http://localhost:8000", engine = MockEngine { request ->
            assertEquals("older:42", request.url.parameters["cursor"])
            assertEquals("100", request.url.parameters["limit"])
            respond("""{"conversation_id":"match:42","messages":[],"next_cursor":null}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertNull(api.messages("match:42", "older:42").nextCursor) } finally { api.close() }
    }
    @Test fun sendUsesChatPortAndAuthenticatedConversationRoute() = runBlocking {
        val api = ChatApi("http://localhost:8000", { "test-token" }, MockEngine { request ->
            assertEquals(3000, request.url.port)
            assertEquals("/chat/conversations/match:42/messages", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("Bearer test-token", request.headers[HttpHeaders.Authorization])
            respond(
                """{"message":{"id":"m1","conversation_id":"match:42","sender_user_id":3,"client_message_id":"batch-42","body":"Привет","created_at":"2026-12-10T09:32:00Z"}}""",
                headers = headersOf(HttpHeaders.ContentType, "application/json"),
            )
        })
        try {
            val sent = api.sendMessage("match:42", "batch-42", "Привет")
            assertEquals("batch-42", sent.clientMessageId)
            assertEquals("Привет", sent.body)
        } finally { api.close() }
    }

    @Test fun unauthorizedSendPreservesStatusForSessionRecovery() = runBlocking {
        val api = ChatApi("http://localhost:8000", engine = MockEngine {
            respond("{}", HttpStatusCode.Unauthorized)
        })
        try {
            try {
                api.sendMessage("match:42", "batch-42", "Привет")
                fail("Expected unauthorized response")
            } catch (error: ApiException) {
                assertEquals(401, error.statusCode)
            }
        } finally { api.close() }
    }
}
