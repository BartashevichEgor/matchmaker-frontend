package com.example.projectmatchmaker

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.projectmatchmaker.network.MatchDto
import com.example.projectmatchmaker.network.NotificationDto
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.intOrNull

@Composable
fun MatchesScreen(
    onCatalog: () -> Unit,
    onChats: () -> Unit,
    onProfile: () -> Unit,
    backendMatches: List<MatchDto>? = null,
    backendEnabled: Boolean = false,
    notifications: List<NotificationDto> = emptyList(),
    onReadNotification: (Int) -> Unit = {},
    errorMessage: String? = null,
    onRetry: () -> Unit = {},
    onOpenMatchChat: (Int) -> Unit = { onChats() },
    currentUserId: Int? = null,
    incomingExamples: List<IncomingExample> = emptyList(),
    respondingTo: String? = null,
    onRespondToExample: (IncomingExample) -> Unit = {},
    acceptedIncomingMatchId: Int? = null,
    incomingLikeAccepted: Boolean = false,
    incomingLikeDismissed: Boolean = false,
    onAcceptIncomingLike: () -> Unit = {},
    onDismissIncomingLike: () -> Unit = {},
    onOpenIncomingChat: () -> Unit = onChats,
    onOpenDemoChat: (String) -> Unit = { onChats() },
    joiningMatchId: Int? = null,
    onJoinProject: (Int) -> Unit = {},
) {
    val hasIncoming = !backendEnabled && !incomingLikeAccepted && !incomingLikeDismissed
    var mutual by remember(currentUserId) { mutableStateOf(!backendEnabled && !hasIncoming) }
    LaunchedEffect(acceptedIncomingMatchId) {
        if (acceptedIncomingMatchId != null) mutual = true
    }
    var showIncomingDetails by remember { mutableStateOf(false) }
    ScreenFrame(MainDestination.MATCHES, onCatalog, onProfile, {}, onChats) {
        PageCard {
            ResponsivePageColumn(
                phonePadding = androidx.compose.foundation.layout.PaddingValues(18.dp),
            ) {
                if (showIncomingDetails) {
                    SecondaryButton("‹  Назад к мэтчам", { showIncomingDetails = false }, Modifier.padding(bottom = 14.dp))
                    PageTitle("Больше информации")
                    MatchCard(demoIncomingMatch, onOpenIncomingChat, showChat = incomingLikeAccepted)
                    if (hasIncoming) {
                        PrimaryButton("Ответить взаимностью", { onAcceptIncomingLike(); mutual = true; showIncomingDetails = false }, modifier = Modifier.padding(top = 12.dp))
                        SecondaryButton("Не интересует", { onDismissIncomingLike(); showIncomingDetails = false }, Modifier.padding(top = 8.dp))
                    }
                    return@ResponsivePageColumn
                }
                PageTitle("Мэтчи")
                Text(
                    if (mutual) "С кем у вас взаимный интерес." else "Кто проявил интерес к вашей анкете.",
                    color = MutedTextColor,
                    fontSize = 13.sp,
                )
                Row(Modifier.fillMaxWidth().padding(top = 14.dp).height(44.dp).background(ChipBgColor, RoundedCornerShape(12.dp)).padding(4.dp)) {
                    MatchTab(if (backendEnabled) "Уведомления (${notifications.count { it.readAt == null } + incomingExamples.size})" else if (hasIncoming) "Отклики (1)" else "Отклики", !mutual, Modifier.weight(1f)) { mutual = false }
                    MatchTab("Взаимные", mutual, Modifier.weight(1f)) { mutual = true }
                }
                errorMessage?.let {
                    Text(it, color = ErrorColor, fontSize = 12.sp)
                    SecondaryButton("Повторить", onRetry)
                }
                if (mutual && backendEnabled && backendMatches == null && errorMessage == null) Text("Загружаем мэтчи…", color = MutedTextColor)
                if (mutual && backendEnabled && backendMatches?.isEmpty() == true && !incomingLikeAccepted) Text("Пока нет взаимных совпадений", color = MutedTextColor)
                Spacer(Modifier.height(12.dp))
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    if (!mutual) {
                        if (backendEnabled) {
                            if (incomingExamples.isNotEmpty()) item {
                                Text("Тестовые входящие отклики", color = MutedTextColor, fontSize = 12.sp)
                            }
                            items(incomingExamples, key = { "incoming-${it.key}" }) { example ->
                                IncomingExampleCard(example, respondingTo, onRespondToExample)
                            }
                            if (notifications.isEmpty() && incomingExamples.isEmpty()) item { Text("Пока нет уведомлений", color = MutedTextColor) }
                            items(notifications, key = { "notification-${it.id}" }) { notification ->
                                Surface(Modifier.fillMaxWidth(), color = if (notification.readAt == null) ChipBgColor else PanelBgColor, shape = RoundedCornerShape(14.dp)) {
                                    Column(Modifier.padding(14.dp)) {
                                        Text(if (notification.type == "project_joined") "Новый участник команды" else "Взаимный мэтч", color = TextDarkColor, fontWeight = FontWeight.Bold)
                                        Text(notification.payload["project_title"]?.jsonPrimitive?.content.orEmpty(), color = MutedTextColor, modifier = Modifier.padding(vertical = 8.dp))
                                        val matchId = notification.payload["match_id"]?.jsonPrimitive?.intOrNull
                                        if (matchId != null) PrimaryButton("Открыть чат", { onReadNotification(notification.id); onOpenMatchChat(matchId) })
                                        if (notification.readAt == null) SecondaryButton("Прочитано", { onReadNotification(notification.id) }, Modifier.padding(top = 8.dp))
                                    }
                                }
                            }
                        } else if (hasIncoming) {
                            item(key = "incoming-demo-label") {
                                Text("Пример отклика", color = MutedTextColor, fontSize = 11.sp)
                            }
                            item(key = "incoming-codegarden") {
                                IncomingLikeCard(
                                    onAccept = { onAcceptIncomingLike(); mutual = true },
                                    onDismiss = onDismissIncomingLike,
                                    onDetails = { showIncomingDetails = true },
                                )
                            }
                        } else {
                            item { Text("Пока нет новых откликов", color = MutedTextColor) }
                        }
                    } else {
                        if (!backendEnabled && incomingLikeAccepted) {
                            item(key = "mutual-codegarden") {
                                Text("Пример взаимного мэтча", color = MutedTextColor, fontSize = 11.sp, modifier = Modifier.padding(bottom = 6.dp))
                                MatchCard(demoIncomingMatch, onOpenIncomingChat)
                            }
                        }
                        items(backendMatches.orEmpty(), key = { "backend-${it.id}" }) { match ->
                            BackendMatchCard(match, currentUserId, joiningMatchId == match.id,
                                onJoin = { onJoinProject(match.id) },
                                onOpenChat = { onOpenMatchChat(match.id) })
                        }
                        if (!backendEnabled) {
                            item(key = "demo-heading") { Text("Примеры мэтчей", color = MutedTextColor, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
                            items(demoMatches, key = { "demo-${it.id}" }) { match -> MatchCard(match, { onOpenDemoChat(match.id) }) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun IncomingExampleCard(example: IncomingExample, respondingTo: String?, onRespond: (IncomingExample) -> Unit) {
    Surface(Modifier.fillMaxWidth(), color = PanelBgColor, shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                val initials = example.title.split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1) }
                ProfileAvatar("", initials, Modifier, 44.dp)
                Column(Modifier.weight(1f).padding(start = 11.dp)) {
                    Text(example.title, color = TextDarkColor, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text(example.subtitle, color = MutedTextColor, fontSize = 13.sp)
                }
            }
            Text(example.description, color = TextDarkColor, fontSize = 14.sp, modifier = Modifier.padding(vertical = 10.dp))
            Text(if (example.isProjectInvitation) "Команда заинтересовалась вашей анкетой." else "Специалист заинтересовался проектом ${example.projectTitle}.", color = MutedTextColor, fontSize = 12.sp)
            PrimaryButton(if (respondingTo == example.key) "Отправляем ответ…" else "Ответить взаимностью",
                { onRespond(example) }, modifier = Modifier.padding(top = 12.dp), enabled = respondingTo == null)
        }
    }
}

@Composable
private fun MatchTab(text: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Box(modifier.fillMaxSize().background(if (selected) PrimaryButtonColor else ChipBgColor, RoundedCornerShape(10.dp)).clickable(onClick = onClick),
        contentAlignment = Alignment.Center) {
        Text(text, color = if (selected) CardBgColor else TextDarkColor, fontSize = 14.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun IncomingLikeCard(onAccept: () -> Unit, onDismiss: () -> Unit, onDetails: () -> Unit) {
    Surface(Modifier.fillMaxWidth(), color = PanelBgColor, shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(14.dp)) {
            Row(Modifier.fillMaxWidth().clickable(onClick = onDetails), verticalAlignment = Alignment.CenterVertically) {
                ProfileAvatar("", "CG", Modifier, 44.dp)
                Column(Modifier.weight(1f).padding(start = 11.dp)) {
                    Text("CodeGarden", color = TextDarkColor, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text("Ищем UI/UX-дизайнера", color = MutedTextColor, fontSize = 14.sp)
                }
                Text("›", color = PrimaryButtonColor, fontSize = 20.sp, modifier = Modifier.padding(horizontal = 12.dp))
            }
            Text("Проект проявил интерес к вашей анкете.", color = TextDarkColor, fontSize = 14.sp, modifier = Modifier.padding(top = 10.dp))
            PrimaryButton("Ответить взаимностью", onAccept, modifier = Modifier.padding(top = 8.dp))
            SecondaryButton("Не интересует", onDismiss, Modifier.padding(top = 10.dp))
        }
    }
}

@Composable
private fun BackendMatchCard(match: MatchDto, currentUserId: Int?, isJoining: Boolean, onJoin: () -> Unit, onOpenChat: () -> Unit) {
    Surface(Modifier.fillMaxWidth(), color = PanelBgColor, shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(14.dp)) {
            Text(match.project?.title ?: "Проект #${match.projectId}", color = TextDarkColor, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            val candidate = match.candidate?.displayName?.takeIf(String::isNotBlank) ?: "Специалист #${match.candidateId}"
            val context = if (match.project?.ownerId == currentUserId) "Мэтч со специалистом: $candidate" else "Команда и проект: ${match.project?.title ?: "#${match.projectId}"}"
            Text(context, color = MutedTextColor, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp, bottom = 8.dp))
            PrimaryButton("Открыть чат", onOpenChat)
            if (match.candidateId == currentUserId) {
                if (match.candidateJoined) {
                    Text("Вы в команде проекта", color = TextDarkColor, fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
                } else if (match.candidateCanJoin) {
                    SecondaryButton(if (isJoining) "Вступаем…" else "Вступить в проект", onJoin, Modifier.padding(top = 8.dp), enabled = !isJoining)
                }
            }
        }
    }
}

@Composable
private fun MatchCard(match: DemoMatch, onOpenChat: () -> Unit, showChat: Boolean = true) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = PanelBgColor,
        shape = RoundedCornerShape(16.dp),
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(color = ProfileAvatarColor, shape = CircleShape, modifier = Modifier.size(52.dp)) {
                    Text(
                        match.initials,
                        color = CardBgColor,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 14.dp),
                    )
                }
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Text(match.name, color = TextDarkColor, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text(match.role, color = MutedTextColor, fontSize = 13.sp)
                }
            }
            Text(match.description, color = TextDarkColor, fontSize = 13.sp, modifier = Modifier.padding(top = 12.dp))
            SkillChips(match.skills)
            if (showChat) PrimaryButton("Открыть чат", onOpenChat)
        }
    }
}

@Preview(name = "Мэтчи · телефон", widthDp = 390, heightDp = 844, showBackground = true)
@Composable
fun MatchesScreenPreview() {
    MaterialTheme { MatchesScreen({}, {}, {}) }
}
