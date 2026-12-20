package com.example.projectmatchmaker.network

import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.call.body
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.HttpSend
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.plugin
import io.ktor.http.HttpHeaders
import io.ktor.client.request.HttpRequestBuilder
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.get
import io.ktor.client.request.delete
import io.ktor.client.request.patch
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.setBody
import io.ktor.client.request.forms.MultiPartFormDataContent
import io.ktor.client.request.forms.formData
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.Headers
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Typed client for the currently implemented backend card/matching routes.
 * The UI can keep its local demo data when this client is not wired in.
 */
class CardsApi(
    private val baseUrl: String = platformApiBaseUrl(),
    private val accessToken: () -> String? = { null },
    private val refreshSession: suspend () -> Boolean = { false },
    engine: HttpClientEngine? = null,
) {
    private val apiUrl = "${baseUrl.trimEnd('/')}/api/v1"
    private val json = Json { ignoreUnknownKeys = true; isLenient = true; encodeDefaults = true }
    private val configure: HttpClientConfig<*>.() -> Unit = {
        expectSuccess = false
        install(ContentNegotiation) { json(json) }
        install(HttpTimeout) { requestTimeoutMillis = 15_000; connectTimeoutMillis = 5_000 }
    }
    private val client = if (engine == null) HttpClient(configure) else HttpClient(engine, configure)

    suspend fun isLocalBackend(): Boolean {
        val health = client.get("${baseUrl.trimEnd('/')}/health").checked().bodyAsText()
        return json.parseToJsonElement(health).jsonObject["environment"]?.jsonPrimitive?.contentOrNull == "local"
    }

    init {
        client.plugin(HttpSend).intercept { request ->
            val response = execute(request)
            if (response.response.status.value == 401 && refreshSession()) {
                request.headers.remove(HttpHeaders.Authorization)
                request.authorize()
                execute(request)
            } else response
        }
    }

    suspend fun allRoles(): List<CatalogItemDto> = allCatalogItems { offset -> roles(offset, 100) }
    suspend fun allSkills(): List<CatalogItemDto> = allCatalogItems { offset -> skills(offset, 100) }

    suspend fun createSkill(name: String): CatalogItemDto = client.post("$apiUrl/skills") {
        authorize()
        contentType(ContentType.Application.Json)
        setBody(CreateSkillDto(name.trim()))
    }.checked().body()

    suspend fun createRole(name: String): CatalogItemDto = client.post("$apiUrl/roles") {
        authorize()
        contentType(ContentType.Application.Json)
        setBody(CreateSkillDto(name.trim()))
    }.checked().body()

    private suspend fun allCatalogItems(page: suspend (Int) -> List<CatalogItemDto>): List<CatalogItemDto> {
        val result = mutableListOf<CatalogItemDto>()
        var offset = 0
        while (true) {
            val items = page(offset)
            result += items
            if (items.size < 100) return result.distinctBy { it.id }
            offset += items.size
        }
    }

    suspend fun myProfile(): ProfileReadDto =
        client.get("$apiUrl/profiles/me") { authorize() }.checked().body()

    suspend fun notifications(): List<NotificationDto> {
        val result = mutableListOf<NotificationDto>()
        do {
            val page: List<NotificationDto> = client.get("$apiUrl/notifications") {
                authorize(); parameter("offset", result.size); parameter("limit", 100)
            }.checked().body()
            result += page
        } while (page.size == 100)
        return result
    }

    suspend fun readNotification(id: Int): NotificationDto =
        client.patch("$apiUrl/notifications/$id/read") { authorize() }.checked().body()

    suspend fun myProfileAvatar(): ByteArray =
        client.get("$apiUrl/profiles/me/avatar") { authorize() }.checked().body()

    suspend fun uploadProfileAvatar(jpeg: ByteArray) {
        client.put("$apiUrl/profiles/me/avatar") {
            authorize()
            setBody(MultiPartFormDataContent(formData {
                append("file", jpeg, Headers.build {
                    append(HttpHeaders.ContentDisposition, "filename=\"avatar.jpg\"")
                    append(HttpHeaders.ContentType, "image/jpeg")
                })
            }))
        }.checked()
    }

    suspend fun deleteProfileAvatar() {
        client.delete("$apiUrl/profiles/me/avatar") { authorize() }.checked()
    }

    suspend fun onboarding(): OnboardingReadDto =
        client.get("$apiUrl/onboarding") { authorize() }.checked().body()

    suspend fun favoriteProfiles(offset: Int = 0, limit: Int = 100): List<PublicProfileDto> =
        client.get("$apiUrl/favorites") {
            authorize()
            parameter("kind", "profile")
            parameter("offset", offset)
            parameter("limit", limit)
        }.checked().body()

    suspend fun favoriteProjects(offset: Int = 0, limit: Int = 100): List<ProjectDto> =
        client.get("$apiUrl/favorites") {
            authorize()
            parameter("kind", "project")
            parameter("offset", offset)
            parameter("limit", limit)
        }.checked().body()

    suspend fun setFavorite(kind: String, targetId: Int, saved: Boolean) {
        require(kind == "profile" || kind == "project")
        val response = if (saved) {
            client.put("$apiUrl/favorites/$kind/$targetId") { authorize() }
        } else {
            client.delete("$apiUrl/favorites/$kind/$targetId") { authorize() }
        }
        response.checked()
    }

    suspend fun updateProfile(profile: ProfileUpdateDto): ProfileReadDto = client.patch("$apiUrl/profiles/me") {
        authorize()
        contentType(ContentType.Application.Json)
        setBody(profile)
    }.checked().body()

    suspend fun updateProfileSkills(skills: List<SkillLevelDto>): ProfileReadDto =
        client.put("$apiUrl/profiles/me/skills") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(ProfileSkillsRequestDto(skills))
        }.checked().body()

    suspend fun skills(offset: Int = 0, limit: Int = 100): List<CatalogItemDto> =
        client.get("$apiUrl/skills") {
            parameter("offset", offset)
            parameter("limit", limit)
        }.checked().body()

    suspend fun roles(offset: Int = 0, limit: Int = 100): List<CatalogItemDto> =
        client.get("$apiUrl/roles") {
            parameter("offset", offset)
            parameter("limit", limit)
        }.checked().body()

    suspend fun projects(
        offset: Int = 0,
        limit: Int = 20,
        skillId: Int? = null,
        roleId: Int? = null,
        mine: Boolean = false,
    ): List<ProjectDto> = client.get("$apiUrl/projects") {
        authorize()
        parameter("offset", offset)
        parameter("limit", limit)
        parameter("mine", mine)
        skillId?.let { parameter("skill_id", it) }
        roleId?.let { parameter("role_id", it) }
    }.checked().body()

    suspend fun createProject(project: ProjectWriteDto): ProjectDto =
        client.post("$apiUrl/projects") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(project)
        }.checked().body()

    suspend fun updateProject(projectId: Int, project: ProjectWriteDto): ProjectDto =
        client.put("$apiUrl/projects/$projectId") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(project)
        }.checked().body()

    suspend fun updateProjectStatus(projectId: Int, status: String): ProjectDto =
        client.patch("$apiUrl/projects/$projectId/status") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(StatusRequestDto(status))
        }.checked().body()

    suspend fun recommendedProjects(limit: Int = 20, offset: Int = 0): List<ProjectScoreDto> =
        client.get("$apiUrl/recommendations/projects") {
            authorize()
            parameter("limit", limit)
            parameter("offset", offset)
        }.checked().body()

    suspend fun recommendedCandidates(projectId: Int, limit: Int = 20, offset: Int = 0): List<CandidateScoreDto> =
        client.get("$apiUrl/projects/$projectId/recommendations/candidates") {
            authorize()
            parameter("limit", limit)
            parameter("offset", offset)
        }.checked().body()

    suspend fun profile(userId: Int): PublicProfileDto =
        client.get("$apiUrl/profiles/$userId") { authorize() }.checked().body()

    suspend fun swipeProject(projectId: Int, decision: String): SwipeResponseDto =
        client.put("$apiUrl/projects/$projectId/my-swipe") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(SwipeRequestDto(decision))
        }.checked().body()

    suspend fun swipeCandidate(projectId: Int, candidateId: Int, decision: String): SwipeResponseDto =
        client.put("$apiUrl/projects/$projectId/candidates/$candidateId/swipe") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(SwipeRequestDto(decision))
        }.checked().body()

    suspend fun matches(offset: Int = 0, limit: Int = 20): List<MatchDto> =
        client.get("$apiUrl/matches") {
            authorize()
            parameter("offset", offset)
            parameter("limit", limit)
        }.checked().body()

    suspend fun allMatches(): List<MatchDto> {
        val result = mutableListOf<MatchDto>()
        do {
            val page = matches(offset = result.size, limit = 100)
            result += page
        } while (page.size == 100)
        return result.distinctBy { it.id }
    }

    suspend fun joinProject(matchId: Int) {
        client.post("$apiUrl/matches/$matchId/join") { authorize() }.checked()
    }

    fun close() = client.close()

    private fun HttpRequestBuilder.authorize() {
        accessToken()?.takeIf { it.isNotBlank() }?.let(::bearerAuth)
    }

    private suspend fun HttpResponse.checked(): HttpResponse {
        if (status.isSuccess()) return this
        val detail = runCatching {
            json.parseToJsonElement(bodyAsText()).jsonObject["detail"]?.jsonPrimitive?.contentOrNull
        }.getOrNull()
        throw ApiException(detail ?: "Ошибка сервера (${status.value})", status.value)
    }
}
