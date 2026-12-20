package com.example.projectmatchmaker

import com.example.projectmatchmaker.auth.*
import com.example.projectmatchmaker.network.AuthApi
import io.ktor.client.engine.mock.*
import io.ktor.http.*
import kotlinx.coroutines.*
import kotlin.test.*

class AuthRepositoryTest {
    private val tokens = """{"access_token":"fresh","refresh_token":"new-refresh","expires_in":900}"""

    @Test fun signingOutRevokesServerSessionAndClearsBothLocalTokens() = runBlocking<Unit> {
        TokenStorage.saveToken("old")
        TokenStorage.saveRefreshToken("old-refresh")
        var requests = 0
        val repository = AuthRepository(AuthApi("http://localhost", MockEngine { request ->
            requests++
            assertEquals(HttpMethod.Post, request.method)
            assertEquals("/api/v1/auth/mobile/logout", request.url.encodedPath)
            assertTrue(request.body.toByteArray().decodeToString().contains("old-refresh"))
            respond("""{"message":"Signed out"}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        }))
        try {
            assertTrue(repository.logoutFromServer().isSuccess)
            assertEquals(1, requests)
            assertFalse(repository.hasSavedSession())
            assertNull(TokenStorage.getRefreshToken())
        } finally { repository.close(); TokenStorage.clearToken() }
    }

    @Test fun unavailableServerCannotPreventLocalSignOut() = runBlocking<Unit> {
        TokenStorage.saveToken("old")
        TokenStorage.saveRefreshToken("old-refresh")
        val repository = AuthRepository(AuthApi("http://localhost", MockEngine {
            respond("{}", HttpStatusCode.ServiceUnavailable)
        }))
        try {
            assertTrue(repository.logoutFromServer().isFailure)
            assertNull(TokenStorage.getToken())
            assertNull(TokenStorage.getRefreshToken())
            assertFalse(repository.hasSavedSession())
        } finally { repository.close(); TokenStorage.clearToken() }
    }

    @Test fun simultaneousUnauthorizedRequestsRotateOnce() = runBlocking<Unit> {
        TokenStorage.saveToken("old")
        TokenStorage.saveRefreshToken("old-refresh")
        val started = CompletableDeferred<Unit>()
        val release = CompletableDeferred<Unit>()
        var requests = 0
        val repository = AuthRepository(AuthApi("http://localhost", MockEngine {
            requests++
            started.complete(Unit)
            release.await()
            respond(tokens, headers = headersOf(HttpHeaders.ContentType, "application/json"))
        }))
        try {
            val first = async { repository.refreshSession() }
            started.await()
            val second = async(start = CoroutineStart.UNDISPATCHED) { repository.refreshSession() }
            release.complete(Unit)
            assertTrue(first.await().isSuccess)
            assertTrue(second.await().isSuccess)
            assertEquals(1, requests)
            assertEquals("fresh", TokenStorage.getToken())
        } finally { repository.close(); TokenStorage.clearToken() }
    }

    @Test fun completedRefreshCannotRestoreASignedOutAccount() = runBlocking<Unit> {
        TokenStorage.saveToken("old")
        TokenStorage.saveRefreshToken("old-refresh")
        val started = CompletableDeferred<Unit>()
        val release = CompletableDeferred<Unit>()
        val repository = AuthRepository(AuthApi("http://localhost", MockEngine {
            started.complete(Unit)
            release.await()
            respond(tokens, headers = headersOf(HttpHeaders.ContentType, "application/json"))
        }))
        try {
            val refresh = async { repository.refreshSession() }
            started.await()
            repository.logout()
            release.complete(Unit)
            assertTrue(refresh.await().isFailure)
            assertNull(TokenStorage.getToken())
            assertNull(TokenStorage.getRefreshToken())
        } finally { repository.close(); TokenStorage.clearToken() }
    }
}
