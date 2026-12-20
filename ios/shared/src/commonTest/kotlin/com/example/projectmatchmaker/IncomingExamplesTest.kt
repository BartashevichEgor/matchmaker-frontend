package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.MatchDto
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlin.test.*

class IncomingExamplesTest {
    private val invitation = IncomingExample(4, "alina", 10, 4, 20, "CreativeLab", "CreativeLab", "Дизайн", "Приглашение")
    private val candidate = IncomingExample(4, "alina", 5, 28, 4, "Мой проект", "Анастасия", "UI/UX", "Описание")
    private fun pending(examples: List<IncomingExample>, projectMode: Boolean = false, matches: List<MatchDto>? = emptyList()) =
        pendingIncomingExamples(examples, 4, "alina", projectMode, 5, matches)

    @Test fun activeModeShowsOnlyCorrespondingDirection() {
        assertEquals(listOf(invitation), pending(listOf(invitation, candidate)))
        assertEquals(listOf(candidate), pending(listOf(invitation, candidate), projectMode = true))
    }

    @Test fun invitationCannotLeakAcrossAccountsOrProjects() {
        val entries = listOf(invitation, candidate)
        assertTrue(pendingIncomingExamples(entries, 19, "alina", false, null, emptyList()).isEmpty())
        assertTrue(pendingIncomingExamples(entries, 4, "someone-else", false, null, emptyList()).isEmpty())
        assertTrue(pendingIncomingExamples(entries, 4, "alina", true, 6, emptyList()).isEmpty())
    }

    @Test fun acceptedPairDisappearsAfterServerReloadButOtherCandidatesRemain() {
        val other = candidate.copy(candidateId = 29)
        val serverMatch = MatchDto(42, candidate.projectId, candidate.candidateId, "now", "room")
        assertEquals(listOf(other), pending(listOf(candidate, other), true, listOf(serverMatch)))
        val restored = Json.decodeFromString<List<MatchDto>>(Json.encodeToString(listOf(serverMatch)))
        assertTrue(pending(listOf(candidate), true, restored).isEmpty())
    }

    @Test fun loadingCannotResurrectAnAcceptedInvitation() {
        assertTrue(pending(listOf(invitation), matches = null).isEmpty())
    }

    @Test fun duplicatePairsRenderOnlyOneCard() {
        assertEquals(1, pending(listOf(invitation, invitation)).size)
    }

    @Test fun fixtureRoundTripPreservesRecipientAndDirection() {
        val decoded = Json.decodeFromString<IncomingExample>(Json.encodeToString(candidate))
        assertEquals(candidate, decoded)
        assertFalse(decoded.isProjectInvitation)
        assertTrue(invitation.isProjectInvitation)
    }
}
