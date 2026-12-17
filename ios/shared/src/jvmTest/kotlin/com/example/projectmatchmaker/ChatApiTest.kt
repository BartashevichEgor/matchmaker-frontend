package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.ApiException
import com.example.projectmatchmaker.network.ChatApi
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.*
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class ChatApiTest {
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
