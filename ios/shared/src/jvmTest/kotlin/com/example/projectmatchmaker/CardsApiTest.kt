package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.*
import io.ktor.client.engine.mock.*
import io.ktor.client.request.*
import io.ktor.http.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class CardsApiTest {
    @Test fun customRoleUsesNewAuthenticatedBackendContract() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", { "token" }, engine = MockEngine { request ->
            assertEquals("/api/v1/roles", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            respond("""{"id":42,"name":"Сервис-дизайнер"}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertEquals(42, api.createRole("Сервис-дизайнер").id) } finally { api.close() }
    }

    @Test fun notificationsUseReadEndpointAndPreserveEventPayload() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", { "token" }, engine = MockEngine { request ->
            assertEquals("/api/v1/notifications/7/read", request.url.encodedPath)
            assertEquals(HttpMethod.Patch, request.method)
            respond("""{"id":7,"type":"match_created","payload":{"match_id":42,"project_title":"TeamFlow"},"created_at":"now","read_at":"now"}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertNotNull(api.readNotification(7).readAt) } finally { api.close() }
    }
    @Test fun membershipUsesAuthenticatedMatchEndpoint() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", { "token" }, engine = MockEngine { request ->
            assertEquals("/api/v1/matches/42/join", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            respond("""{"message":"You joined the project."}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { api.joinProject(42) } finally { api.close() }
    }

    @Test fun profilePatchIncludesSkillsInSameRequest() {
        val body = Json.encodeToString(ProfileUpdateDto(firstName = "Alina", skills = listOf(SkillLevelDto(42, 3))))
        assertTrue(body.contains("\"skills\":[{\"skill_id\":42,\"level\":3}]"))
    }

    @Test fun avatarUsesAuthenticatedMultipartEndpoint() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", { "token" }, engine = MockEngine { request ->
            assertEquals("/api/v1/profiles/me/avatar", request.url.encodedPath)
            assertEquals(HttpMethod.Put, request.method)
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            assertTrue(request.body.contentType.toString().startsWith("multipart/form-data"))
            respond("""{"has_photo":true}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { api.uploadProfileAvatar(byteArrayOf(1, 2, 3)) } finally { api.close() }
    }

    @Test fun customSkillUsesAuthenticatedCatalogEndpoint() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", { "token" }, engine = MockEngine { request ->
            assertEquals("/api/v1/skills", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("Bearer token", request.headers[HttpHeaders.Authorization])
            respond("""{"id":42,"name":"Kotlin"}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertEquals(42, api.createSkill(" Kotlin ").id) } finally { api.close() }
    }
    @Test fun swipeDirectionUsesProfileForProjectAndOwnedProjectForCandidate() = runBlocking<Unit> {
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

    @Test fun expiredTokenRefreshesAndRetriesOnce() = runBlocking<Unit> {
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

    @Test fun persistentUnauthorizedDoesNotLoop() = runBlocking<Unit> {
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

    @Test fun rolesBeyondFirstPageRemainSelectable() = runBlocking<Unit> {
        val api = CardsApi("http://localhost", engine = MockEngine { request ->
            val offset = request.url.parameters["offset"]!!.toInt()
            val body = if (offset == 0) (1..100).joinToString(",", "[", "]") { """{"id":$it,"name":"Role $it"}""" }
                else """[{"id":101,"name":"Last role"}]"""
            respond(body, headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { assertEquals(101, api.allRoles().size) } finally { api.close() }
    }
}
