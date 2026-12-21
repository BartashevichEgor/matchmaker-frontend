package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.ApiException
import com.example.projectmatchmaker.network.BroadcastMessageDto
import com.example.projectmatchmaker.network.ChatApi
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.*
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class OnlineBroadcastTest {
    private fun message(id: String) = BroadcastMessageDto(id, 2, "Мария", "client-$id", "Привет", "2026-12-13T10:00:00Z", 2)

    @Test fun acknowledgementDoesNotDuplicateSocketMessage() {
        val item = message("same")
        assertEquals(listOf(item), mergeBroadcastMessages(listOf(item), item))
    }

    @Test fun feedIsBoundedAndAccountStateStartsEmpty() {
        var feed = emptyList<BroadcastMessageDto>()
        repeat(201) { feed = mergeBroadcastMessages(feed, message(it.toString())) }
        assertEquals(200, feed.size)
        assertEquals("1", feed.first().id)
        assertTrue(OnlineBroadcastState().messages.isEmpty())
        assertEquals("", OnlineBroadcastState().draft)
    }

    @Test fun broadcastDoesNotRequireMatchOrRecipientIds() = runBlocking {
        val api = ChatApi("http://localhost:8000", { "token" }, MockEngine { request ->
            assertEquals(3000, request.url.port)
            assertEquals("/chat/broadcast/messages", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            respond("""{"message":{"id":"b1","sender_user_id":1,"sender_name":"Алина","client_message_id":"one","body":"Привет","created_at":"2026-12-13T10:00:00Z","recipient_count":2},"duplicate":false}""",
                headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertEquals(2, api.broadcast("one", "Привет").recipientCount) } finally { api.close() }
    }

    @Test fun disconnectedRecipientsReturnRecoverableConflict() = runBlocking {
        val api = ChatApi("http://localhost:8000", engine = MockEngine { respond("""{"error":"no_online_recipients"}""", HttpStatusCode.Conflict) })
        try {
            val error = assertFailsWith<ApiException> { api.broadcast("one", "Привет") }
            assertEquals(409, error.statusCode)
        } finally { api.close() }
    }
}
