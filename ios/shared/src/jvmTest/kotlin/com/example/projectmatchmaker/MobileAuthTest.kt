package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.AuthApi
import io.ktor.client.engine.mock.*
import io.ktor.http.*
import io.ktor.http.content.TextContent
import kotlinx.coroutines.runBlocking
import kotlin.test.*

class MobileAuthTest {
    @Test fun logoutRevokesOnlyTheCurrentRefreshSession() = runBlocking<Unit> {
        val api = AuthApi("http://localhost", MockEngine { request ->
            assertEquals("/api/v1/auth/mobile/logout", request.url.encodedPath)
            assertEquals(HttpMethod.Post, request.method)
            assertTrue((request.body as TextContent).text.contains("\"refresh_token\":\"this-device\""))
            respond("""{"message":"Signed out"}""", headers = headersOf(HttpHeaders.ContentType, "application/json"))
        })
        try { api.logout("this-device") } finally { api.close() }
    }
}
