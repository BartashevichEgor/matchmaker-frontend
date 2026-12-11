package com.example.projectmatchmaker

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class BroadcastDeliveryTest {
    @Test fun retrySkipsConfirmedRecipientsAndReusesMessageId() = runBlocking {
        val delivery = BroadcastDelivery("batch")
        val requests = mutableListOf<Pair<String, String>>()
        var shouldFail = true
        val send: suspend (String, String, String) -> Unit = { recipient, id, body ->
            assertEquals("Привет", body)
            requests += recipient to id
            if (recipient == "b" && shouldFail) {
                shouldFail = false
                throw IllegalStateException("connection lost")
            }
        }
        try {
            delivery.send(listOf("a", "b", "c"), " Привет ", deliver = send)
            fail("Expected interruption")
        } catch (_: IllegalStateException) {}
        assertEquals(setOf("a"), delivery.deliveredIds)
        delivery.send(listOf("a", "b", "c"), " Привет ", deliver = send)
        assertEquals(listOf("a", "b", "b", "c"), requests.map { it.first })
        assertEquals(requests[1].second, requests[2].second)
        assertEquals(setOf("a", "b", "c"), delivery.deliveredIds)
    }

    @Test fun duplicateRecipientsGetOneMessageAndEmptyBodyIsRejected() = runBlocking {
        val delivery = BroadcastDelivery("batch")
        var calls = 0
        delivery.send(listOf("a", "a"), "Message") { _, _, _ -> calls++ }
        assertEquals(1, calls)
        try {
            delivery.send(listOf("b"), " ") { _, _, _ -> calls++ }
            fail("Expected validation error")
        } catch (_: IllegalArgumentException) {}
        assertEquals(1, calls)
    }

    @Test fun cancellationDoesNotAcknowledgeRecipient() = runBlocking {
        val delivery = BroadcastDelivery("batch")
        try {
            delivery.send(listOf("a"), "Message") { _, _, _ -> throw CancellationException() }
            fail("Expected cancellation")
        } catch (_: CancellationException) {}
        assertTrue(delivery.deliveredIds.isEmpty())
    }
}
