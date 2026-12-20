package com.example.projectmatchmaker

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.IconButton
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.projectmatchmaker.network.ChatApi
import com.example.projectmatchmaker.network.ChatCandidateSummaryDto
import com.example.projectmatchmaker.network.ChatConversationDto
import com.example.projectmatchmaker.network.ChatMessageDto
import com.example.projectmatchmaker.network.ChatProjectSummaryDto
import com.example.projectmatchmaker.network.ApiException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.random.Random

private const val DEMO_CONVERSATION_ID = "demo:codegarden"
private const val DEMO_CANDIDATE_ID = 9201
private const val DEMO_OWNER_ID = 9200

private val demoConversation = ChatConversationDto(
    id = DEMO_CONVERSATION_ID,
    matchId = -1,
    createdAt = "2026-11-25T09:30:00Z",
    project = ChatProjectSummaryDto(id = -1, title = "CodeGarden", ownerId = DEMO_OWNER_ID),
    candidate = ChatCandidateSummaryDto(userId = DEMO_CANDIDATE_ID, displayName = "Мария Волкова", headline = "UI/UX-дизайнер"),
    unreadCount = 1,
)

private val demoConversationList = listOf(
    demoConversation,
    ChatConversationDto(
        id = "demo:alexey", matchId = -2, createdAt = "2026-11-25T18:45:00Z",
        project = ChatProjectSummaryDto(-2, "Backend-команда", DEMO_OWNER_ID),
        candidate = ChatCandidateSummaryDto(9202, "Алексей Ковалёв", "Backend-разработчик"), unreadCount = 1,
    ),
    ChatConversationDto(
        id = "demo:teamflow", matchId = -3, createdAt = "2026-11-25T17:22:00Z",
        project = ChatProjectSummaryDto(-3, "TeamFlow", DEMO_OWNER_ID),
        candidate = ChatCandidateSummaryDto(9203, "Мария Волкова", "UI/UX-дизайнер"), unreadCount = 0,
    ),
    ChatConversationDto(
        id = "demo:daniil", matchId = -4, createdAt = "2026-11-25T17:22:00Z",
        project = ChatProjectSummaryDto(-3, "TeamFlow", DEMO_OWNER_ID),
        candidate = ChatCandidateSummaryDto(9204, "Даниил Орлов", "QA-инженер"),
    ),
)

private val demoChatSeed = listOf(
    ChatMessageDto("demo-message-1", DEMO_CONVERSATION_ID, DEMO_CANDIDATE_ID, "demo-seed-1", "Привет! Увидела ваш проект в каталоге. Ищете дизайнера?", "2026-11-25T09:30:00Z"),
    ChatMessageDto("demo-message-2", DEMO_CONVERSATION_ID, DEMO_OWNER_ID, "demo-seed-2", "Да, будем рады познакомиться и рассказать подробнее.", "2026-11-25T09:32:00Z"),
)

private val sampleChatSeeds = mapOf(
    DEMO_CONVERSATION_ID to demoChatSeed,
    "demo:alexey" to listOf(
        ChatMessageDto("demo-alexey-1", "demo:alexey", 9202, "seed-a1", "Привет! Кажется, у нас хорошее совпадение.", "2026-11-25T18:42:00Z"),
        ChatMessageDto("demo-alexey-2", "demo:alexey", DEMO_OWNER_ID, "seed-a2", "Привет! Да, расскажи о своём опыте.", "2026-11-25T18:44:00Z"),
        ChatMessageDto("demo-alexey-3", "demo:alexey", 9202, "seed-a3", "Давай обсудим идею проекта?", "2026-11-25T18:45:00Z"),
    ),
    "demo:teamflow" to listOf(
        ChatMessageDto("demo-teamflow-1", "demo:teamflow", 9203, "seed-t1", "Привет! Рады познакомиться.", "2026-11-25T17:20:00Z"),
        ChatMessageDto("demo-teamflow-2", "demo:teamflow", 9203, "seed-t2", "Мы отправили тебе описание проекта.", "2026-11-25T17:22:00Z"),
    ),
)

@Composable
fun ChatsScreen(
    onCatalog: () -> Unit,
    onMatches: () -> Unit,
    onProfile: () -> Unit,
    api: ChatApi? = null,
    accessToken: String? = null,
    currentUserId: Int? = null,
    onlineBroadcast: OnlineBroadcastState? = null,
    initialMatchId: Int? = null,
    onMatchChatRequestHandled: (Int) -> Unit = {},
    initialDemoChatId: String? = null,
    onDemoChatRequestHandled: (String) -> Unit = {},
    demoMessages: Map<String, List<ChatMessageDto>> = emptyMap(),
    onDemoMessagesChange: (String, List<ChatMessageDto>) -> Unit = { _, _ -> },
    onSessionUnauthorized: () -> Unit = {},
) {
    var conversations by remember { mutableStateOf(emptyList<ChatConversationDto>()) }
    var selected by remember { mutableStateOf<ChatConversationDto?>(null) }
    var nextCursor by remember(selected?.id) { mutableStateOf<String?>(null) }
    var loadingOlder by remember(selected?.id) { mutableStateOf(false) }
    var messages by remember(selected?.id) { mutableStateOf(emptyList<ChatMessageDto>()) }
    var pendingSend by remember { mutableStateOf<Triple<String, String, String>?>(null) }
    var draft by remember(selected?.id) { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var listLoading by remember { mutableStateOf(false) }
    var listError by remember { mutableStateOf<String?>(null) }
    var openingMatch by remember { mutableStateOf(false) }
    var openingError by remember { mutableStateOf<String?>(null) }
    val matchRequest = remember { MatchChatRequest(initialMatchId) }
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var connection by remember { mutableStateOf("Подключаемся…") }
    var reload by remember { mutableStateOf(0) }
    var chatQuery by remember { mutableStateOf("") }
    var broadcastProjectId by remember { mutableStateOf<Int?>(null) }
    var demoBroadcast by remember { mutableStateOf(false) }
    var onlineBroadcastOpen by remember { mutableStateOf(false) }
    fun sampleMessages(id: String) = demoMessages[id] ?: sampleChatSeeds[id].orEmpty()
    val scope = rememberCoroutineScope()
    val messageListState = rememberLazyListState()

    LaunchedEffect(initialMatchId) {
        val previous = matchRequest.pendingId
        matchRequest.update(initialMatchId)
        if (matchRequest.pendingId != null && matchRequest.pendingId != previous) {
            selected = null
            error = null
        }
    }

    fun backToChats() {
        selected = null
        error = null
        reload += 1
    }

    PlatformBackHandler(enabled = selected != null || matchRequest.pendingId != null) {
        if (selected != null) backToChats()
        else matchRequest.pendingId?.let { matchRequest.complete(it); onMatchChatRequestHandled(it); onMatches() }
    }

    fun openDemoChat(conversation: ChatConversationDto = demoConversation) {
        val sample = sampleMessages(conversation.id)
        selected = conversation.copy(lastMessage = sample.lastOrNull())
        messages = sample
        connection = "Пример чата"
        error = null
        draft = ""
    }

    LaunchedEffect(initialDemoChatId) {
        val id = initialDemoChatId ?: return@LaunchedEffect
        demoConversationList.firstOrNull { it.id == id }?.let { openDemoChat(it) }
        onDemoChatRequestHandled(id)
    }

    LaunchedEffect(api, accessToken, reload, matchRequest.pendingId) {
        if (matchRequest.pendingId != null) return@LaunchedEffect
        if (api == null || accessToken.isNullOrBlank()) {
            conversations = if (api == null) emptyList() else conversations
            listError = if (api == null) "Чат-сервис не подключён." else "Войдите в аккаунт, чтобы открыть чаты."
            return@LaunchedEffect
        }
        listLoading = true
        listError = null
        runCatching { api.conversations() }
            .onSuccess {
                conversations = it.sortedByDescending { chat -> chat.lastMessage?.createdAt ?: chat.createdAt }
            }
            .onFailure {
                if (it is kotlinx.coroutines.CancellationException) throw it
                listError = it.toChatMessage("Не удалось загрузить список чатов")
                if ((it as? ApiException)?.statusCode == 401) onSessionUnauthorized()
            }
        listLoading = false
    }

    LaunchedEffect(api, accessToken, matchRequest.pendingId, reload) {
        val matchId = matchRequest.pendingId ?: return@LaunchedEffect
        openingError = null
        if (api == null || accessToken.isNullOrBlank()) {
            openingError = "Войдите в аккаунт, чтобы открыть переписку."
            return@LaunchedEffect
        }
        openingMatch = true
        try {
            val conversation = api.conversationForMatch(matchId)
            if (matchRequest.complete(matchId)) {
                selected = conversation
                conversations = (conversations.filterNot { it.id == conversation.id } + conversation)
                onMatchChatRequestHandled(matchId)
            }
        } catch (failure: Throwable) {
            if (failure is kotlinx.coroutines.CancellationException) throw failure
            if (matchRequest.pendingId == matchId) {
                openingError = failure.toChatMessage("Не удалось открыть переписку")
                if ((failure as? ApiException)?.statusCode == 401) onSessionUnauthorized()
            }
        } finally {
            if (matchRequest.pendingId == matchId || matchRequest.pendingId == null) openingMatch = false
        }
    }

    LaunchedEffect(api, accessToken, selected?.id, reload) {
        val conversation = selected ?: return@LaunchedEffect
        if (conversation.id.startsWith("demo:")) {
            messages = sampleMessages(conversation.id)
            loading = false
            error = null
            connection = "Пример чата"
            return@LaunchedEffect
        }
        val chatApi = api ?: return@LaunchedEffect
        if (accessToken.isNullOrBlank()) return@LaunchedEffect
        messages = emptyList()
        error = null
        nextCursor = null
        loading = true
        runCatching { chatApi.messages(conversation.id) }
            .onSuccess { page ->
                nextCursor = page.nextCursor
                messages = (messages + page.messages).distinctBy { it.id }.sortedBy { it.createdAt }
                runCatching { chatApi.markRead(conversation.id) }
                conversations = conversations.map { if (it.id == conversation.id) it.copy(unreadCount = 0) else it }
            }
            .onFailure {
                if (it is kotlinx.coroutines.CancellationException) throw it
                error = it.toChatMessage("Не удалось загрузить переписку")
                if ((it as? ApiException)?.statusCode == 401) onSessionUnauthorized()
            }
        loading = false
    }

    LaunchedEffect(api, accessToken, selected?.matchId) {
        val conversation = selected ?: return@LaunchedEffect
        if (conversation.id.startsWith("demo:")) return@LaunchedEffect
        val chatApi = api ?: return@LaunchedEffect
        val token = accessToken?.takeIf(String::isNotBlank) ?: return@LaunchedEffect
        var retryDelay = 1_000L
        while (currentCoroutineContext().isActive) {
            try {
                connection = "Подключаемся…"
                chatApi.listen(conversation.matchId, token, onConnected = { connection = "В сети" }) { incoming ->
                    messages = mergeMessages(messages, incoming, selected?.id)
                    conversations = conversations.map {
                        if (it.id == conversation.id) it.copy(lastMessage = incoming) else it
                    }
                    if (selected?.id == conversation.id) {
                        connection = "В сети"
                        runCatching { chatApi.markRead(conversation.id) }
                    }
                }
                connection = "Соединение закрыто · переподключаемся…"
            } catch (failure: Throwable) {
                if (failure is kotlinx.coroutines.CancellationException) throw failure
                if ((failure as? ApiException)?.statusCode == 401) { onSessionUnauthorized(); return@LaunchedEffect }
                connection = "Нет соединения · переподключаемся…"
            }
            delay(retryDelay)
            retryDelay = (retryDelay * 2).coerceAtMost(10_000L)
        }
    }

    // REST clients also create messages, so reconcile while the screen is visible.
    LaunchedEffect(api, accessToken, selected?.id) {
        val chatApi = api ?: return@LaunchedEffect
        if (accessToken.isNullOrBlank()) return@LaunchedEffect
        while (currentCoroutineContext().isActive) {
            delay(5_000)
            try {
                conversations = chatApi.conversations().sortedByDescending { it.lastMessage?.createdAt ?: it.createdAt }
                listError = null
                selected?.takeUnless { it.id.startsWith("demo:") }?.let { chat ->
                    val page = chatApi.messages(chat.id)
                    messages = (messages + page.messages).distinctBy { it.id }.sortedBy { it.createdAt }
                    chatApi.markRead(chat.id)
                    conversations = conversations.map { if (it.id == chat.id) it.copy(unreadCount = 0) else it }
                }
            } catch (failure: Throwable) {
                if (failure is kotlinx.coroutines.CancellationException) throw failure
                if ((failure as? ApiException)?.statusCode == 401) { onSessionUnauthorized(); return@LaunchedEffect }
            }
        }
    }

    LaunchedEffect(selected?.id, messages.lastOrNull()?.id) {
        if (selected != null && messages.isNotEmpty()) messageListState.animateScrollToItem(messages.lastIndex)
    }

    fun sendMessage(conversation: ChatConversationDto) {
        val body = draft.trim()
        if (body.isEmpty() || sending) return
        if (conversation.id.startsWith("demo:")) {
            val existing = sampleMessages(conversation.id)
            val timestamp = "2026-11-25T09:${(34 + existing.size).toString().padStart(2, '0')}:00Z"
            val sent = ChatMessageDto(
                id = "demo-message-${Random.nextLong().toULong()}",
                conversationId = conversation.id,
                senderUserId = DEMO_OWNER_ID,
                clientMessageId = "demo-client-${Random.nextLong().toULong()}",
                body = body,
                createdAt = timestamp,
            )
            val updatedMessages = existing + sent
            onDemoMessagesChange(conversation.id, updatedMessages)
            messages = updatedMessages
            conversations = conversations.map { if (it.id == conversation.id) it.copy(lastMessage = sent) else it }
            draft = ""
            return
        }
        val chatApi = api ?: return
        sending = true
        val request = pendingSend?.takeIf { it.first == conversation.id && it.second == body }
            ?: Triple(conversation.id, body, "mobile-${Random.nextLong().toULong()}").also { pendingSend = it }
        scope.launch {
            runCatching { chatApi.sendMessage(conversation.id, request.third, body) }
                .onSuccess { sent ->
                    messages = mergeMessages(messages, sent, selected?.id)
                    conversations = conversations.map { if (it.id == conversation.id) it.copy(lastMessage = sent) else it }
                    if (pendingSend?.third == request.third) pendingSend = null
                    if (selected?.id == conversation.id) {
                        draft = clearAcknowledgedDraft(draft, body)
                        error = null
                    }
                }
                .onFailure {
                    if (it is kotlinx.coroutines.CancellationException) throw it
                    if (selected?.id == conversation.id) error = it.toChatMessage("Не удалось отправить сообщение")
                    if ((it as? ApiException)?.statusCode == 401) onSessionUnauthorized()
                }
            sending = false
        }
    }

    ScreenFrame(MainDestination.CHATS, onCatalog, onProfile, onMatches, {}) {
        PageCard {
            Column(Modifier.fillMaxSize().imePadding().padding(horizontal = 24.dp, vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                val ownedChats = conversations.filter { currentUserId != null && it.project.ownerId == currentUserId }
                val broadcastChats = if (demoBroadcast) {
                    demoConversationList.filter { it.id != "demo:teamflow" }.map {
                        it.copy(project = ChatProjectSummaryDto(-3, "TeamFlow", DEMO_OWNER_ID))
                    }
                } else ownedChats.filter { it.project.id == broadcastProjectId }
                if (onlineBroadcastOpen && onlineBroadcast != null) {
                    OnlineBroadcastContent(onlineBroadcast, api, currentUserId, onBack = { onlineBroadcastOpen = false })
                } else if (broadcastProjectId != null || demoBroadcast) {
                    BroadcastContent(
                        recipients = broadcastChats,
                        isDemo = demoBroadcast,
                        onBack = { broadcastProjectId = null; demoBroadcast = false; reload += 1 },
                        onSend = { conversationId, messageId, body ->
                            if (demoBroadcast) {
                                val previous = sampleMessages(conversationId)
                                val sent = ChatMessageDto(messageId, conversationId, DEMO_OWNER_ID, messageId, body, "2026-12-10T09:32:00Z")
                                onDemoMessagesChange(conversationId, mergeMessages(previous, sent))
                            } else {
                                checkNotNull(api).sendMessage(conversationId, messageId, body)
                            }
                        },
                    )
                } else if (selected == null && matchRequest.pendingId != null) {
                    Column(Modifier.widthIn(max = 760.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        PageTitle("Переписка по мэтчу")
                        if (openingMatch) Text("Открываем нужный чат…", color = MutedTextColor)
                        openingError?.let {
                            Text(it, color = ErrorColor, fontSize = 13.sp)
                            PrimaryButton("Повторить", { reload += 1 })
                        }
                        SecondaryButton("‹  К мэтчам", {
                            matchRequest.pendingId?.let { matchRequest.complete(it); onMatchChatRequestHandled(it) }
                            onMatches()
                        })
                    }
                } else if (selected == null) {
                    Column(Modifier.widthIn(max = 760.dp).fillMaxWidth()) {
                        PageTitle("Чаты")
                        if (onlineBroadcast != null) {
                            PrimaryButton("Общая рассылка", { onlineBroadcastOpen = true }, modifier = Modifier.padding(top = 12.dp))
                            Text(if (onlineBroadcast.connected) "В сети: ${onlineBroadcast.onlineCount} · сообщений: ${onlineBroadcast.messages.size}"
                                else onlineBroadcast.connectionError ?: "Подключаем общую рассылку…", color = MutedTextColor, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                        }
                        Box(Modifier.padding(top = 8.dp, bottom = 14.dp)) {
                            FormField(chatQuery, { chatQuery = it }, "Найти чат")
                        }
                        ownedChats.firstOrNull()?.let { chat ->
                            SecondaryButton("Рассылка участникам", { broadcastProjectId = chat.project.id }, Modifier.width(230.dp).padding(bottom = 14.dp))
                        }
                        if (api == null) SecondaryButton("Пример рассылки", { demoBroadcast = true }, Modifier.width(210.dp).padding(bottom = 14.dp))
                        val query = chatQuery.trim()
                        val matchingChats = conversations.filter { peerName(it, currentUserId).name.contains(query, ignoreCase = true) }
                        val matchingExamples = (if (api == null) demoConversationList else emptyList()).filter { peerName(it, demoPeerUserId(it)).name.contains(query, ignoreCase = true) }
                        when {
                            listLoading && conversations.isEmpty() -> Text("Загружаем чаты…", color = MutedTextColor, modifier = Modifier.padding(vertical = 20.dp))
                            listError != null -> {
                                Text(listError.orEmpty(), color = ErrorColor, fontSize = 13.sp, modifier = Modifier.padding(vertical = 12.dp))
                                PrimaryButton("Повторить", onClick = { reload += 1 })
                                if (api == null) Text("Пока сервис недоступен, можно открыть пример и попробовать интерфейс.", color = MutedTextColor, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp, bottom = 6.dp))
                                matchingExamples.forEach { sample ->
                                    ConversationRow(sample.copy(lastMessage = sampleMessages(sample.id).lastOrNull()), demoPeerUserId(sample), isDemo = true) { openDemoChat(sample) }
                                }
                            }
                            conversations.isEmpty() -> {
                                Column(Modifier.fillMaxWidth()) {
                                    Text("Пока нет чатов. Они появятся после взаимного мэтча.", color = MutedTextColor, fontSize = 14.sp, modifier = Modifier.padding(vertical = 12.dp))
                                    if (api == null) Text("Пример переписки", color = MutedTextColor, fontSize = 11.sp, modifier = Modifier.padding(bottom = 6.dp))
                                    matchingExamples.forEach { sample ->
                                        ConversationRow(sample.copy(lastMessage = sampleMessages(sample.id).lastOrNull()), demoPeerUserId(sample), isDemo = true) { openDemoChat(sample) }
                                    }
                                }
                            }
                            else -> LazyColumn(verticalArrangement = Arrangement.spacedBy(14.dp), modifier = Modifier.fillMaxSize()) {
                                if (matchingChats.isEmpty() && matchingExamples.isEmpty()) item { Text("Чаты не найдены", color = MutedTextColor) }
                                items(matchingChats, key = ChatConversationDto::id) { conversation ->
                                    ConversationRow(conversation, currentUserId) { selected = conversation }
                                }
                                if (matchingExamples.isNotEmpty()) item(key = "demo-chats-heading") { Text("Примеры переписок", color = MutedTextColor, fontSize = 11.sp, fontWeight = FontWeight.Bold) }
                                items(matchingExamples, key = { it.id }) { sample ->
                                    ConversationRow(sample.copy(lastMessage = sampleMessages(sample.id).lastOrNull()), demoPeerUserId(sample), isDemo = true) { openDemoChat(sample) }
                                }
                            }
                        }
                    }
                } else {
                    val conversation = selected!!
                    Column(Modifier.fillMaxHeight().widthIn(max = 820.dp).fillMaxWidth()) {
                        SecondaryButton("‹  Назад к чатам", ::backToChats, Modifier.width(190.dp).padding(bottom = 14.dp))
                        Surface(color = PanelBgColor, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                val peer = peerName(conversation, if (conversation.id.startsWith("demo:")) demoPeerUserId(conversation) else currentUserId)
                                Avatar(peer.initials, 44.dp)
                                Column(Modifier.padding(start = 12.dp)) {
                                    Text(peer.name, color = TextDarkColor, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                                    Text(connection, color = MutedTextColor, fontSize = 13.sp)
                                }
                            }
                        }
                        if (conversation.id.startsWith("demo:")) {
                            Text(
                                "Демо-чат · сообщения сохраняются только в этом примере",
                                color = MutedTextColor,
                                fontSize = 10.sp,
                                modifier = Modifier.padding(vertical = 7.dp),
                            )
                        }
                        val failedMessage = pendingSend?.takeIf { it.first == conversation.id && !sending && error != null }
                        if (error != null && failedMessage == null) {
                            Text(error.orEmpty(), color = ErrorColor, fontSize = 13.sp, modifier = Modifier.padding(vertical = 14.dp))
                            if (messages.isEmpty()) PrimaryButton("Повторить", onClick = { reload += 1 })
                        }
                        LazyColumn(
                            state = messageListState,
                            modifier = Modifier.weight(1f).fillMaxWidth().padding(vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            reverseLayout = false,
                        ) {
                            if (nextCursor != null) item(key = "older") {
                                SecondaryButton(if (loadingOlder) "Загружаем…" else "Предыдущие сообщения", {
                                    if (!loadingOlder) scope.launch {
                                        loadingOlder = true
                                        try {
                                            val page = checkNotNull(api).messages(conversation.id, nextCursor)
                                            if (selected?.id != conversation.id) return@launch
                                            messages = (page.messages + messages).distinctBy { it.id }.sortedBy { it.createdAt }
                                            nextCursor = page.nextCursor
                                        } catch (failure: Throwable) {
                                            if (failure is kotlinx.coroutines.CancellationException) throw failure
                                            if (selected?.id == conversation.id) error = failure.toChatMessage("Не удалось загрузить историю")
                                        } finally { loadingOlder = false }
                                    }
                                }, enabled = !loadingOlder)
                            }
                            if (messages.isEmpty() && loading) {
                                item { Text("Загружаем переписку…", color = MutedTextColor, modifier = Modifier.padding(12.dp)) }
                            } else if (messages.isEmpty()) {
                                item { Text("Начните переписку", color = MutedTextColor, modifier = Modifier.padding(12.dp)) }
                            }
                            val messageOwnerId = if (conversation.id.startsWith("demo:")) DEMO_OWNER_ID else currentUserId ?: -1
                            items(messages, key = ChatMessageDto::id) { message ->
                                MessageBubble(message.body, message.createdAt, message.senderUserId == messageOwnerId)
                            }
                            if (failedMessage != null) {
                                item(key = "failed-message") {
                                    MessageBubble(failedMessage.second, "", isMine = true)
                                    Text("Не удалось отправить", color = ErrorColor, fontSize = 13.sp, modifier = Modifier.padding(vertical = 8.dp))
                                    SecondaryButton("Повторить", {
                                        draft = failedMessage.second
                                        sendMessage(conversation)
                                    }, Modifier.width(145.dp))
                                }
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = draft,
                                onValueChange = { draft = it.take(4000) },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                                keyboardActions = KeyboardActions(onSend = { sendMessage(conversation) }),
                                placeholder = { Text("Напишите сообщение…", color = MutedTextColor, fontSize = 13.sp) },
                                shape = RoundedCornerShape(14.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = PrimaryButtonColor,
                                    unfocusedBorderColor = BorderColor,
                                    focusedContainerColor = InputBgColor,
                                    unfocusedContainerColor = InputBgColor,
                                    focusedTextColor = TextDarkColor,
                                    unfocusedTextColor = TextDarkColor,
                                    cursorColor = PrimaryButtonColor,
                                ),
                            )
                            Spacer(Modifier.width(6.dp))
                            IconButton(
                                enabled = draft.isNotBlank() && !sending && (api != null || conversation.id.startsWith("demo:")),
                                onClick = { sendMessage(conversation) },
                                modifier = Modifier.size(48.dp).background(if (draft.isNotBlank() && !sending) PrimaryButtonColor else PrimaryButtonColor.copy(alpha = .45f), CircleShape),
                            ) { Text("→", color = CardBgColor, fontSize = 20.sp) }
                        }
                    }
                }
            }
        }
    }
}

private fun demoPeerUserId(conversation: ChatConversationDto): Int =
    if (conversation.id in setOf("demo:alexey", "demo:daniil")) DEMO_OWNER_ID else conversation.candidate.userId

private enum class BroadcastStep { RECIPIENTS, MESSAGE, SENT }

@Composable
private fun BroadcastContent(
    recipients: List<ChatConversationDto>,
    isDemo: Boolean,
    onBack: () -> Unit,
    onSend: suspend (conversationId: String, messageId: String, body: String) -> Unit,
) {
    var step by remember { mutableStateOf(BroadcastStep.RECIPIENTS) }
    var selectedIds by remember { mutableStateOf(emptySet<String>()) }
    var sentIds by remember { mutableStateOf(emptySet<String>()) }
    var draft by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }
    var sendFailed by remember { mutableStateOf(false) }
    var sendRequested by remember { mutableStateOf(false) }
    val messageId = remember { "broadcast-${Random.nextLong().toULong()}" }
    val delivery = remember(messageId) { BroadcastDelivery(messageId) }
    val scope = rememberCoroutineScope()
    val selected = recipients.filter { it.id in selectedIds }
    val projectTitle = recipients.firstOrNull()?.project?.title.orEmpty()
    BoxWithConstraints(Modifier.fillMaxSize()) {
    Column(Modifier.fillMaxHeight().widthIn(max = if (maxWidth >= 600.dp) 616.dp else 760.dp).fillMaxWidth()) {
        SecondaryButton(
            if (step == BroadcastStep.MESSAGE && !sendRequested) "‹  К получателям" else "‹  Назад к чатам",
            { if (step == BroadcastStep.MESSAGE && !sendRequested) step = BroadcastStep.RECIPIENTS else onBack() },
            Modifier.width(190.dp).padding(bottom = 14.dp),
            enabled = !isSending,
        )
        if (isDemo) Text("Пример · сообщения сохраняются в демонстрационных чатах", color = MutedTextColor, fontSize = 11.sp)
        when (step) {
            BroadcastStep.RECIPIENTS -> {
                PageTitle("Новая рассылка")
                Text(projectTitle, color = TextDarkColor, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 10.dp))
                Text("Выберите получателей из мэтчей проекта.", color = MutedTextColor, fontSize = 14.sp)
                LazyColumn(
                    Modifier.weight(1f).fillMaxWidth(),
                    contentPadding = PaddingValues(vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    items(recipients, key = ChatConversationDto::id) { chat ->
                        val checked = chat.id in selectedIds
                        Surface(
                            color = PanelBgColor,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().toggleable(checked, role = Role.Checkbox) {
                                selectedIds = if (it) selectedIds + chat.id else selectedIds - chat.id
                            },
                        ) {
                            Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                Avatar(chat.candidate.displayName.initials(), 44.dp)
                                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                                    Text(chat.candidate.displayName, color = TextDarkColor, fontWeight = FontWeight.Bold)
                                    chat.candidate.headline?.let { Text(it, color = MutedTextColor, fontSize = 14.sp) }
                                }
                                Checkbox(checked, onCheckedChange = null,
                                    colors = CheckboxDefaults.colors(checkedColor = PrimaryButtonColor, uncheckedColor = BorderColor, checkmarkColor = CardBgColor))
                            }
                        }
                    }
                }
                PrimaryButton(
                    if (selected.isEmpty()) "Выберите получателей" else "Написать сообщение (${selected.size})",
                    { step = BroadcastStep.MESSAGE },
                    enabled = selected.isNotEmpty(),
                )
            }
            BroadcastStep.MESSAGE -> {
                Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())) {
                PageTitle("Сообщение для рассылки")
                BroadcastSummary("От имени $projectTitle", selected.joinToString { it.candidate.displayName })
                FormLabel("Сообщение")
                if (!sendRequested) {
                    FormField(draft, { draft = it.take(4000) }, "Напишите сообщение…", minLines = 5)
                } else {
                    BroadcastSummary("Текст сообщения", draft)
                }
                Text("Каждый получит сообщение в своём чате.", color = MutedTextColor, fontSize = 14.sp, modifier = Modifier.padding(top = 12.dp))
                if (sendFailed) {
                    Text("Отправлено: ${sentIds.size} из ${selected.size}. Повторите отправку остальным.", color = ErrorColor, modifier = Modifier.padding(top = 12.dp))
                }
                }
                PrimaryButton(
                    when {
                        isSending -> "Отправляем…"
                        sendFailed -> "Повторить отправку"
                        else -> "Отправить (${selected.size})"
                    },
                    onClick = {
                        isSending = true
                        sendRequested = true
                        sendFailed = false
                        scope.launch {
                            try {
                                delivery.send(selected.map { it.id }, draft,
                                    onDelivered = { sentIds = sentIds + it },
                                    deliver = onSend)
                                step = BroadcastStep.SENT
                            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                                throw cancelled
                            } catch (_: Exception) {
                                sendFailed = true
                            } finally {
                                isSending = false
                            }
                        }
                    },
                    enabled = !isSending && draft.isNotBlank() && selected.isNotEmpty(),
                )
            }
            BroadcastStep.SENT -> {
                Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())) {
                PageTitle("Рассылка отправлена")
                BroadcastSummary("Получателей: ${sentIds.size}", selected.joinToString("\n") { it.candidate.displayName })
                }
                PrimaryButton("Вернуться в чаты", onBack)
            }
        }
    }
    }
}

@Composable
private fun BroadcastSummary(title: String, description: String) {
    Surface(color = PanelBgColor, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().padding(top = 10.dp)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Text(title, color = TextDarkColor, fontWeight = FontWeight.Bold)
            Text(description, color = TextDarkColor, fontSize = 14.sp)
        }
    }
}

internal fun mergeMessages(current: List<ChatMessageDto>, incoming: ChatMessageDto, conversationId: String? = incoming.conversationId): List<ChatMessageDto> =
    if (incoming.conversationId != conversationId || current.any { it.id == incoming.id || (it.senderUserId == incoming.senderUserId && it.clientMessageId == incoming.clientMessageId) }) current
    else (current + incoming).sortedBy(ChatMessageDto::createdAt)

internal fun clearAcknowledgedDraft(current: String, sentBody: String): String = if (current.trim() == sentBody) "" else current

private fun Throwable.toChatMessage(fallback: String): String {
    if (this is kotlinx.coroutines.CancellationException) throw this
    val details = message.orEmpty()
    return if (details.contains("unexpected end of stream", ignoreCase = true) ||
        details.contains("eofexception", ignoreCase = true) ||
        details.contains("no route to host", ignoreCase = true) ||
        details.contains("timeout", ignoreCase = true) ||
        details.contains("connect", ignoreCase = true) ||
        details.contains("refused", ignoreCase = true)
    ) {
        "Не удалось подключиться к сервису чатов. Попробуйте ещё раз позже или откройте пример переписки."
    } else details.ifBlank { fallback }
}

private data class PeerName(val name: String, val initials: String)

private fun peerName(conversation: ChatConversationDto, currentUserId: Int?): PeerName {
    val peer = if (currentUserId == conversation.candidate.userId) conversation.project.title else conversation.candidate.displayName
    return PeerName(peer.ifBlank { "Мэтч" }, peer.initials())
}

private fun String.initials(): String = trim().split(Regex("\\s+")).filter(String::isNotBlank).take(2).joinToString("") { it.first().uppercase() }.ifBlank { "MM" }

@Composable
private fun ConversationRow(conversation: ChatConversationDto, currentUserId: Int?, isDemo: Boolean = false, onClick: () -> Unit) {
    val peer = peerName(conversation, currentUserId)
    Surface(color = PanelBgColor, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(Modifier.padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(peer.initials, 44.dp)
            Column(Modifier.weight(1f).padding(start = 11.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(peer.name, color = TextDarkColor, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.weight(1f), maxLines = 1)
                    Text(conversation.lastMessage?.createdAt?.substringAfter('T')?.take(5).orEmpty(), color = MutedTextColor, fontSize = 10.sp)
                }
                Text(conversation.lastMessage?.body ?: "Новый мэтч. Начните диалог", color = MutedTextColor, fontSize = 14.sp, maxLines = 2, modifier = Modifier.padding(top = 4.dp))
                if (isDemo) Text("Пример · можно написать", color = PrimaryButtonColor, fontSize = 10.sp, modifier = Modifier.padding(top = 3.dp))
            }
            if (conversation.unreadCount > 0) {
                Surface(color = PrimaryButtonColor, shape = CircleShape, modifier = Modifier.padding(start = 8.dp)) {
                    Text(conversation.unreadCount.toString(), color = CardBgColor, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp))
                }
            }
        }
    }
}

@Composable
private fun MessageBubble(text: String, timestamp: String, isMine: Boolean) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (isMine) Arrangement.End else Arrangement.Start) {
        Column(Modifier.fillMaxWidth(.88f).clip(RoundedCornerShape(14.dp)).background(if (isMine) PrimaryButtonColor else InputBgColor).padding(12.dp)) {
            Text(text, color = if (isMine) CardBgColor else TextDarkColor, fontSize = 14.sp, lineHeight = 20.sp)
            if (timestamp.isNotBlank()) {
                Text(timestamp.substringAfter('T').take(5), color = if (isMine) CardBgColor.copy(alpha = .8f) else MutedTextColor, fontSize = 11.sp, modifier = Modifier.align(Alignment.End).padding(top = 3.dp))
            }
        }
    }
}

@Composable
private fun Avatar(initials: String, size: Dp = 42.dp) {
    Surface(color = ProfileAvatarColor, shape = CircleShape, modifier = Modifier.size(size)) {
        Box(contentAlignment = Alignment.Center) {
            Text(initials, color = CardBgColor, fontSize = if (size < 40.dp) 10.sp else 14.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        }
    }
}

@Preview(name = "Чаты · телефон", widthDp = 390, heightDp = 844, showBackground = true)
@Composable
fun ChatsScreenPreview() {
    MaterialTheme { ChatsScreen({}, {}, {}) }
}
