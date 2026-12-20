package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.CardsApi
import com.example.projectmatchmaker.network.MatchDto
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import projectmatchmaker.shared.generated.resources.Res

/** Local demonstration invitations. The opposite like is seeded through the real API.
 * This is deliberately separate from NotificationDto: the server has no single-like event yet.
 */
@Serializable
data class IncomingExample(
    val recipientId: Int,
    val recipientUsername: String,
    val projectId: Int,
    val candidateId: Int,
    val projectOwnerId: Int,
    val projectTitle: String,
    val title: String,
    val subtitle: String,
    val description: String,
) {
    val key: String get() = "$projectId:$candidateId"
    val isProjectInvitation: Boolean get() = recipientId == candidateId
}

internal suspend fun loadIncomingExamples(): List<IncomingExample> =
    Json.decodeFromString(Res.readBytes("files/incoming-examples.json").decodeToString())

internal fun pendingIncomingExamples(
    examples: List<IncomingExample>,
    userId: Int?,
    username: String,
    projectMode: Boolean,
    ownedProjectId: Int?,
    matches: List<MatchDto>?,
): List<IncomingExample> {
    // Until the server match list arrives we cannot know whether an invitation was accepted.
    if (userId == null || matches == null) return emptyList()
    return examples.filter { example ->
        example.recipientId == userId && example.recipientUsername == username &&
            (if (projectMode) example.projectOwnerId == userId && example.projectId == ownedProjectId &&
                example.candidateId != userId else example.candidateId == userId && example.projectOwnerId != userId) &&
            matches.none { it.projectId == example.projectId && it.candidateId == example.candidateId }
    }.distinctBy { it.key }
}

internal suspend fun acceptIncomingExample(
    api: CardsApi,
    example: IncomingExample,
    currentUserId: Int?,
    ownedProjectId: Int?,
): MatchDto {
    require(example.recipientId == currentUserId) { "Отклик относится к другому аккаунту." }
    val response = if (example.isProjectInvitation) {
        api.swipeProject(example.projectId, "like")
    } else {
        require(example.projectOwnerId == currentUserId && example.projectId == ownedProjectId) {
            "Отклик относится к другому проекту."
        }
        api.swipeCandidate(example.projectId, example.candidateId, "like")
    }
    // Never manufacture a mutual match if the opposite server like is missing.
    return checkNotNull(response.match) { "Отклик отправлен. Взаимный мэтч появится после ответа второй стороны." }
}
