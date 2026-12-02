package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.*
import io.ktor.client.engine.mock.*
import io.ktor.client.request.*
import io.ktor.http.*
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class CardsApiTest {
    @Test fun swipeDirectionUsesProfileForProjectAndOwnedProjectForCandidate() = runBlocking {
        val paths = mutableListOf<String>()
        val engine = MockEngine { request ->
            paths += request.url.encodedPath
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            assertEquals(HttpMethod.Put, request.method)
            respond("""{"decision":"like","match":null}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        }
        val api = CardsApi("http://localhost", { "token" }, engine = engine)
        try {
            api.swipeProject(42, "like")
            api.swipeCandidate(17, 23, "like")
            assertEquals(listOf("/api/v1/projects/42/my-swipe", "/api/v1/projects/17/candidates/23/swipe"), paths)
        } finally { api.close() }
    }

    @Test fun expiredTokenRefreshesAndRetriesOnce() = runBlocking {
        var token = "expired"
        var refreshes = 0
        var calls = 0
        val engine = MockEngine { request ->
            calls++
            if (calls == 1) respond("{}", HttpStatusCode.Unauthorized)
            else {
                assertEquals("Bearer fresh", request.headers[HttpHeaders.Authorization])
                respond("[]", headers = headersOf(HttpHeaders.ContentType, "application/json"))
            }
        }
        val api = CardsApi("http://localhost", { token }, { refreshes++; token = "fresh"; true }, engine)
        try { api.matches(); assertEquals(2, calls); assertEquals(1, refreshes) } finally { api.close() }
    }

    @Test fun persistentUnauthorizedDoesNotLoop() = runBlocking {
        var calls = 0
        val api = CardsApi("http://localhost", { "token" }, { true }, MockEngine {
            calls++; respond("{}", HttpStatusCode.Unauthorized)
        })
        try {
            val error = try { api.matches(); fail("Expected unauthorized response") } catch (expected: ApiException) { expected }
            assertEquals(401, error.statusCode)
            assertEquals(2, calls)
        } finally { api.close() }
    }

    @Test fun rolesBeyondFirstPageRemainSelectable() = runBlocking {
        val api = CardsApi("http://localhost", engine = MockEngine { request ->
            val offset = request.url.parameters["offset"]!!.toInt()
            val body = if (offset == 0) (1..100).joinToString(",", "[", "]") { """{"id":$it,"name":"Role $it"}""" }
                else """[{"id":101,"name":"Last role"}]"""
            respond(body, headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertEquals(101, api.allRoles().size) } finally { api.close() }
    }
}
