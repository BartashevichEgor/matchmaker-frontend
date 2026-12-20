package com.example.projectmatchmaker.network

import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.call.body
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.websocket.DefaultClientWebSocketSession
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeout
import io.ktor.client.plugins.websocket.WebSockets
import io.ktor.client.plugins.websocket.webSocketSession
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.get
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import io.ktor.websocket.Frame
import io.ktor.websocket.close
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.int

@Serializable
data class ChatCandidateSummaryDto(
    @SerialName("user_id") val userId: Int,
    @SerialName("display_name") val displayName: String,
    val headline: String? = null,
    @SerialName("avatar_url") val avatarUrl: String? = null,
)

@Serializable
data class ChatProjectSummaryDto(
    val id: Int,
    val title: String,
    @SerialName("owner_id") val ownerId: Int,
    val kind: String? = null,
)

@Serializable
data class ChatMessageDto(
    val id: String,
    @SerialName("conversation_id") val conversationId: String,
    @SerialName("sender_user_id") val senderUserId: Int,
    @SerialName("client_message_id") val clientMessageId: String,
    val body: String,
    @SerialName("created_at") val createdAt: String,
)

@Serializable
data class ChatConversationDto(
    val id: String,
    @SerialName("match_id") val matchId: Int,
    @SerialName("created_at") val createdAt: String = "",
    val project: ChatProjectSummaryDto,
    val candidate: ChatCandidateSummaryDto,
    @SerialName("last_message") val lastMessage: ChatMessageDto? = null,
    @SerialName("unread_count") val unreadCount: Int = 0,
)

@Serializable
data class ChatMessagesPageDto(
    @SerialName("conversation_id") val conversationId: String,
    val messages: List<ChatMessageDto>,
    @SerialName("next_cursor") val nextCursor: String? = null,
    @SerialName("unread_count") val unreadCount: Int = 0,
)

@Serializable
private data class ChatSendRequestDto(
    @SerialName("client_message_id") val clientMessageId: String,
    val body: String,
)

@Serializable
private data class ChatSocketSendDto(
    val type: String = "send",
    @SerialName("client_message_id") val clientMessageId: String,
    val body: String,
)

@Serializable
private data class ChatSendResponseDto(val message: ChatMessageDto)

@Serializable
private data class ChatSocketAuthDto(
    val type: String = "authenticate",
    @SerialName("access_token") val accessToken: String,
    @SerialName("match_id") val matchId: Int,
)

@Serializable
data class BroadcastMessageDto(
    val id: String,
    @SerialName("sender_user_id") val senderUserId: Int,
    @SerialName("sender_name") val senderName: String,
    @SerialName("client_message_id") val clientMessageId: String,
    val body: String,
    @SerialName("created_at") val createdAt: String,
    @SerialName("recipient_count") val recipientCount: Int,
)

@Serializable
private data class BroadcastResponseDto(val message: BroadcastMessageDto)

@Serializable
private data class BroadcastAuthDto(val type: String = "authenticate", @SerialName("access_token") val accessToken: String)

/** REST and authenticated WebSocket client for the separate backend chat service. */
class ChatApi(
    apiBaseUrl: String = platformApiBaseUrl(),
    private val accessToken: () -> String? = { null },
    engine: HttpClientEngine? = null,
) {
    private val coreApiUrl = "${apiBaseUrl.trimEnd('/')}/api/v1"
    private val baseUrl = apiBaseUrl.trimEnd('/').replace(Regex(":8000$"), ":3000")
    private val json = Json { ignoreUnknownKeys = true; isLenient = true; encodeDefaults = true }
    private val configure: HttpClientConfig<*>.() -> Unit = {
        expectSuccess = false
        install(ContentNegotiation) { json(json) }
        install(WebSockets)
        install(HttpTimeout) { requestTimeoutMillis = 15_000; connectTimeoutMillis = 5_000 }
    }
    private val client = if (engine == null) HttpClient(configure) else HttpClient(engine, configure)
    private class Connection(val socket: DefaultClientWebSocketSession) {
        val pending = mutableMapOf<String, CompletableDeferred<ChatMessageDto>>()
    }
    private val connections = mutableMapOf<String, Connection>()

    suspend fun conversations(): List<ChatConversationDto> =
        client.get("$baseUrl/chat/conversations") { authorize() }.checked().body()

    /** Resolve exactly the requested match without waiting for the full conversation list.
     * The message endpoint creates its conversation after checking the same match access.
     */
    suspend fun conversationForMatch(matchId: Int): ChatConversationDto {
        require(matchId > 0) { "Некорректный мэтч." }
        val match: MatchDto = client.get("$coreApiUrl/matches/$matchId/chat-access") { authorize() }.checked().body()
        check(match.id == matchId && match.roomKey.isNotBlank()) { "Не удалось определить нужную переписку." }
        val project = checkNotNull(match.project) { "Не удалось загрузить проект мэтча." }
        val candidate = checkNotNull(match.candidate) { "Не удалось загрузить участника мэтча." }
        check(project.id == match.projectId && candidate.userId == match.candidateId) { "Данные участников мэтча не совпадают." }
        return ChatConversationDto(match.roomKey, match.id, match.createdAt, project, candidate)
    }

    suspend fun messages(conversationId: String, cursor: String? = null): ChatMessagesPageDto =
        client.get("$baseUrl/chat/conversations/${conversationId.encodePathSegment()}/messages") {
            authorize()
            parameter("limit", 100)
            cursor?.let { parameter("cursor", it) }
        }.checked().body()

    suspend fun sendMessage(conversationId: String, clientMessageId: String, body: String): ChatMessageDto {
        val active = connections[conversationId]
        if (active != null) {
            val ack = CompletableDeferred<ChatMessageDto>()
            check(active.pending.put(clientMessageId, ack) == null) { "Это сообщение уже отправляется" }
            try {
                active.socket.send(Frame.Text(json.encodeToString(ChatSocketSendDto(clientMessageId = clientMessageId, body = body))))
                return withTimeout(15_000) { ack.await() }
            } finally { active.pending.remove(clientMessageId) }
        }
        return client.post("$baseUrl/chat/conversations/${conversationId.encodePathSegment()}/messages") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(ChatSendRequestDto(clientMessageId, body))
        }.checked().body<ChatSendResponseDto>().message
    }

    suspend fun markRead(conversationId: String) {
        client.post("$baseUrl/chat/conversations/${conversationId.encodePathSegment()}/read") {
            authorize()
        }.checked()
    }

    suspend fun broadcast(clientMessageId: String, body: String): BroadcastMessageDto =
        client.post("$baseUrl/chat/broadcast/messages") {
            authorize()
            contentType(ContentType.Application.Json)
            setBody(ChatSendRequestDto(clientMessageId, body.trim()))
        }.checked().body<BroadcastResponseDto>().message

    suspend fun listenBroadcast(
        token: String,
        onConnected: () -> Unit,
        onPresence: (Int) -> Unit,
        onMessage: (BroadcastMessageDto) -> Unit,
    ) {
        val url = baseUrl.replaceFirst("https://", "wss://").replaceFirst("http://", "ws://") + "/chat/broadcast/ws"
        val socket = client.webSocketSession(urlString = url)
        try {
            socket.send(Frame.Text(json.encodeToString(BroadcastAuthDto(accessToken = token))))
            for (frame in socket.incoming) {
                if (frame !is Frame.Text) continue
                val event = json.parseToJsonElement(frame.data.decodeToString()).jsonObject
                when (event["type"]?.jsonPrimitive?.content) {
                    "authenticated" -> onConnected()
                    "presence" -> onPresence(event.getValue("online_count").jsonPrimitive.int)
                    "broadcast_message" -> onMessage(json.decodeFromJsonElement(event.getValue("message")))
                    "error" -> {
                        val code = event["code"]?.jsonPrimitive?.content
                        throw ApiException("Не удалось подключиться к общей рассылке", when (code) {
                            "unauthorized" -> 401
                            "forbidden" -> 403
                            else -> 503
                        })
                    }
                }
            }
        } finally { socket.close() }
    }

    suspend fun listen(matchId: Int, token: String, onConnected: () -> Unit = {}, onMessage: suspend (ChatMessageDto) -> Unit) {
        val socketUrl = baseUrl.replaceFirst("https://", "wss://").replaceFirst("http://", "ws://") + "/chat/ws"
        val socket = client.webSocketSession(urlString = socketUrl)
        val connection = Connection(socket)
        var conversationId: String? = null
        try {
            socket.send(Frame.Text(json.encodeToString(ChatSocketAuthDto(accessToken = token, matchId = matchId))))
            for (frame in socket.incoming) {
                if (frame !is Frame.Text) continue
                val event = json.parseToJsonElement(frame.data.decodeToString()).jsonObject
                when (event["type"]?.jsonPrimitive?.content) {
                    "authenticated" -> {
                        conversationId = event.getValue("conversation_id").jsonPrimitive.content
                        connections[conversationId] = connection
                        onConnected()
                    }
                    "message_ack" -> {
                        val message = json.decodeFromJsonElement<ChatMessageDto>(event.getValue("message"))
                        connection.pending[message.clientMessageId]?.complete(message)
                    }
                    "message" -> onMessage(json.decodeFromJsonElement(event.getValue("message")))
                    "error" -> {
                        val code = event["code"]?.jsonPrimitive?.content
                        throw ApiException(when (code) {
                            "rate_limited" -> "Слишком много сообщений. Подождите перед повторной отправкой."
                            "forbidden" -> "Отправка недоступна для этого мэтча."
                            else -> "Не удалось подключиться к чату."
                        }, when (code) { "unauthorized" -> 401; "forbidden" -> 403; "rate_limited" -> 429; else -> 503 })
                    }
                }
            }
        } finally {
            if (connections[conversationId] === connection) connections.remove(conversationId)
            connection.pending.values.forEach { it.completeExceptionally(ApiException("Соединение прервано. Повторите отправку.")) }
            socket.close()
        }
    }

    fun close() = client.close()

    private fun io.ktor.client.request.HttpRequestBuilder.authorize() {
        accessToken()?.takeIf(String::isNotBlank)?.let(::bearerAuth)
    }

    private suspend fun io.ktor.client.statement.HttpResponse.checked(): io.ktor.client.statement.HttpResponse {
        if (status.isSuccess()) return this
        throw ApiException("Чат-сервис ответил с ошибкой (${status.value}): ${bodyAsText().take(160)}", status.value)
    }

    private fun String.encodePathSegment(): String = replace("%", "%25").replace("/", "%2F")
}
