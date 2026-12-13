package com.example.projectmatchmaker

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.example.projectmatchmaker.network.ApiException
import com.example.projectmatchmaker.network.BroadcastMessageDto
import com.example.projectmatchmaker.network.ChatApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.random.Random

/** Messages received during this login; offline delivery belongs to the next sprint. */
@Stable
class OnlineBroadcastState {
    var messages by mutableStateOf(emptyList<BroadcastMessageDto>())
        private set
    var connected by mutableStateOf(false)
        internal set
    var onlineCount by mutableStateOf(0)
        internal set
    var connectionError by mutableStateOf<String?>(null)
        internal set
    var draft by mutableStateOf("")
    var sending by mutableStateOf(false)
        internal set
    var sendError by mutableStateOf<String?>(null)
        internal set
    var deliveredCount by mutableStateOf<Int?>(null)
        internal set
    internal var pending: Pair<String, String>? = null
    fun receive(message: BroadcastMessageDto) { messages = mergeBroadcastMessages(messages, message) }
}

internal fun mergeBroadcastMessages(current: List<BroadcastMessageDto>, incoming: BroadcastMessageDto): List<BroadcastMessageDto> =
    (current.filterNot { it.id == incoming.id } + incoming).sortedBy { it.createdAt }.takeLast(200)

@Composable
internal fun rememberOnlineBroadcast(
    api: ChatApi?, token: String?, active: Boolean, onUnauthorized: () -> Unit,
): OnlineBroadcastState {
    // A changed login must never inherit another account's messages or unsent draft.
    val state = remember(token) { OnlineBroadcastState() }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val unauthorized by rememberUpdatedState(onUnauthorized)
    LaunchedEffect(api, token, active, lifecycle) {
        if (api == null || token.isNullOrBlank() || !active) return@LaunchedEffect
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            var retry = 1_000L
            while (currentCoroutineContext().isActive) {
                try {
                    api.listenBroadcast(token, onConnected = {
                        state.connected = true
                        state.connectionError = null
                        retry = 1_000L
                    }, onPresence = { state.onlineCount = it }, onMessage = state::receive)
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (failure: Exception) {
                    if ((failure as? ApiException)?.statusCode == 401) { unauthorized(); return@repeatOnLifecycle }
                    if ((failure as? ApiException)?.statusCode == 403) {
                        state.connectionError = "Подтвердите почту, чтобы участвовать в рассылке"
                        return@repeatOnLifecycle
                    }
                    state.connectionError = "Нет соединения. Переподключаемся…"
                } finally {
                    state.connected = false
                    state.onlineCount = 0
                }
                delay(retry)
                retry = (retry * 2).coerceAtMost(10_000L)
            }
        }
    }
    return state
}

@Composable
internal fun OnlineBroadcastContent(state: OnlineBroadcastState, api: ChatApi?, currentUserId: Int?, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val list = rememberLazyListState()
    LaunchedEffect(state.messages.lastOrNull()?.id) {
        if (state.messages.isNotEmpty()) list.animateScrollToItem(state.messages.lastIndex)
    }
    Column(Modifier.widthIn(max = 820.dp).fillMaxHeight().fillMaxWidth()) {
        SecondaryButton("‹  Назад к чатам", onBack, Modifier.width(190.dp).padding(bottom = 12.dp))
        PageTitle("Общая рассылка")
        Text("Сообщение получат все пользователи, которые сейчас онлайн.", color = MutedTextColor, fontSize = 14.sp, modifier = Modifier.padding(vertical = 8.dp))
        Text(if (state.connected) "В сети: ${state.onlineCount} · получателей: ${(state.onlineCount - 1).coerceAtLeast(0)}"
             else state.connectionError ?: "Подключаемся…", color = if (state.connected) TextDarkColor else ErrorColor, fontSize = 13.sp)
        Text("Офлайн-пользователи в эту рассылку не включаются.", color = MutedTextColor, fontSize = 11.sp)
        LazyColumn(Modifier.weight(1f).fillMaxWidth().padding(vertical = 12.dp), state = list, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (state.messages.isEmpty()) item {
                Text("Здесь появятся общие сообщения. Мэтч для участия не нужен.", color = MutedTextColor, modifier = Modifier.padding(vertical = 18.dp))
            }
            items(state.messages, key = { it.id }) { message ->
                val mine = message.senderUserId == currentUserId
                Row(Modifier.fillMaxWidth(), horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start) {
                    Column(Modifier.fillMaxWidth(.9f).clip(RoundedCornerShape(14.dp))
                        .background(if (mine) PrimaryButtonColor else InputBgColor).padding(12.dp)) {
                        val color = if (mine) CardBgColor else TextDarkColor
                        Text(if (mine) "Вы" else message.senderName, color = color, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text(message.body, color = color, modifier = Modifier.padding(vertical = 6.dp))
                        Text(message.createdAt.substringAfter('T').take(5) + if (mine) " · отправлено: ${message.recipientCount}" else "", color = color, fontSize = 11.sp)
                    }
                }
            }
        }
        state.sendError?.let { Text(it, color = ErrorColor, fontSize = 13.sp, modifier = Modifier.padding(bottom = 8.dp)) }
        FormField(state.draft, { if (!state.sending) { state.draft = it.take(4000); state.sendError = null } }, "Сообщение всем онлайн…", minLines = 2)
        if (state.connected && state.onlineCount < 2) Text("Пока никто другой не онлайн. Откройте приложение под вторым аккаунтом.", color = MutedTextColor, fontSize = 12.sp, modifier = Modifier.padding(vertical = 8.dp))
        PrimaryButton(if (state.sending) "Отправляем…" else "Отправить всем онлайн", onClick = {
            val chatApi = api ?: return@PrimaryButton
            val body = state.draft.trim()
            val request = state.pending?.takeIf { it.second == body } ?: ("online-${Random.nextLong().toULong()}" to body).also { state.pending = it }
            state.sending = true
            state.sendError = null
            scope.launch {
                try {
                    val message = chatApi.broadcast(request.first, request.second)
                    state.receive(message)
                    state.deliveredCount = message.recipientCount
                    state.pending = null
                    state.draft = ""
                } catch (cancelled: CancellationException) { throw cancelled
                } catch (error: Exception) {
                    state.sendError = when ((error as? ApiException)?.statusCode) {
                        409 -> "Получатели отключились. Дождитесь пользователей онлайн и повторите."
                        429 -> "Слишком много сообщений. Повторите через минуту."
                        401 -> "Сессия истекла. Войдите в аккаунт снова."
                        else -> "Сообщение не отправлено. Повторите попытку."
                    }
                } finally { state.sending = false }
            }
        }, enabled = api != null && state.connected && state.onlineCount > 1 && state.draft.isNotBlank() && !state.sending)
    }
}

@Preview(name = "Общая рассылка · телефон", widthDp = 390, heightDp = 844, showBackground = true)
@Preview(name = "Общая рассылка · планшет", widthDp = 800, heightDp = 1100, showBackground = true)
@Composable
private fun OnlineBroadcastPreview() {
    MaterialTheme { OnlineBroadcastContent(remember { OnlineBroadcastState().apply { connected = true; onlineCount = 3 } }, null, 1, {}) }
}
