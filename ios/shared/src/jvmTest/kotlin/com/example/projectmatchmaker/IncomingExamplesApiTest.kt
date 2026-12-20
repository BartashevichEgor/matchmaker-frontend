package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.*
import io.ktor.client.engine.mock.*
import io.ktor.http.*
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class IncomingExamplesApiTest {
    private val invitation = IncomingExample(4, "alina", 10, 4, 20, "CreativeLab", "CreativeLab", "Дизайн", "Приглашение")
    private val candidate = IncomingExample(4, "alina", 5, 28, 4, "Мой проект", "Анастасия", "UI/UX", "Описание")
    private val jsonHeaders = headersOf(HttpHeaders.ContentType, "application/json")

    @Test fun reciprocationUsesCorrectActorAndOnlyServerMatch() = runBlocking<Unit> {
        for ((example, path) in listOf(invitation to "/api/v1/projects/10/my-swipe", candidate to "/api/v1/projects/5/candidates/28/swipe")) {
            val api = CardsApi("http://localhost", { "session" }, engine = MockEngine { request ->
                assertEquals(path, request.url.encodedPath)
                assertEquals(HttpMethod.Put, request.method)
                assertEquals("Bearer session", request.headers[HttpHeaders.Authorization])
                assertTrue(request.body.toByteArray().decodeToString().contains("\"decision\":\"like\""))
                respond("""{"decision":"like","match":{"id":42,"project_id":${example.projectId},"candidate_id":${example.candidateId},"created_at":"now","room_key":"room"}}""", headers = jsonHeaders)
            })
            try { assertEquals(42, acceptIncomingExample(api, example, 4, 5).id) } finally { api.close() }
        }
    }

    @Test fun missingOppositeLikeDoesNotCreateFakeMutual() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", engine = MockEngine {
            respond("""{"decision":"like","match":null}""", headers = jsonHeaders)
        })
        try { assertFailsWith<IllegalStateException> { acceptIncomingExample(api, invitation, 4, null) } } finally { api.close() }
    }

    @Test fun wrongUserOrProjectCannotSendAnAnswer() = runBlocking<Unit> {
        var requests = 0
        val api = CardsApi("http://localhost", engine = MockEngine { requests++; error("Unexpected request") })
        try {
            assertFailsWith<IllegalArgumentException> { acceptIncomingExample(api, invitation, 19, null) }
            assertFailsWith<IllegalArgumentException> { acceptIncomingExample(api, candidate, 4, 99) }
            assertEquals(0, requests)
        } finally { api.close() }
    }

    @Test fun unavailableBackendDoesNotAcceptOrHideInvitation() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", engine = MockEngine { respond("{}", HttpStatusCode.ServiceUnavailable) })
        try { assertFailsWith<ApiException> { acceptIncomingExample(api, invitation, 4, null) } } finally { api.close() }
    }

    @Test fun matchesBeyondFirstPageAlsoRemoveAcceptedExamples() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", engine = MockEngine { request ->
            val offset = request.url.parameters["offset"]!!.toInt()
            assertEquals("100", request.url.parameters["limit"])
            val ids = if (offset == 0) 1..100 else 101..101
            respond(ids.joinToString(",", "[", "]") { """{"id":$it,"project_id":$it,"candidate_id":4,"created_at":"now","room_key":"room-$it"}""" }, headers = jsonHeaders)
        })
        try { assertEquals(101, api.allMatches().size) } finally { api.close() }
    }

    @Test fun fixturesAreEnabledOnlyForExplicitLocalEnvironment() = runBlocking<Unit> {
        for (environment in listOf("local", "production", "")) {
            val api = CardsApi("http://localhost", engine = MockEngine { request ->
                assertEquals("/health", request.url.encodedPath)
                respond("""{"environment":"$environment"}""", headers = jsonHeaders)
            })
            try { assertEquals(environment == "local", api.isLocalBackend()) } finally { api.close() }
        }
    }
}
