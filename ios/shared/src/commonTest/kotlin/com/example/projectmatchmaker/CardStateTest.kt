package com.example.projectmatchmaker

import androidx.compose.ui.unit.*
import com.example.projectmatchmaker.network.*
import kotlinx.serialization.json.Json
import kotlin.test.*

class CardStateTest {
    private val roles = listOf(CatalogItemDto(2, "Frontend"), CatalogItemDto(4, "UI/UX"))
    private val skills = listOf(CatalogItemDto(7, "Kotlin"), CatalogItemDto(9, "Figma"))

    @Test fun completedLoginOpensReadyAccount() {
        assertEquals(SetupDestination.READY, setupDestination("none", true, false))
        assertEquals(SetupDestination.READY, setupDestination("none", false, true))
        assertEquals(SetupDestination.READY, setupDestination(null, true, false))
    }
    @Test fun incompleteSetupUsesRegistrationIntent() {
        assertEquals(SetupDestination.PROFILE_FORM, setupDestination("profile", false, false))
        assertEquals(SetupDestination.PROJECT_FORM, setupDestination("project", false, false))
    }
    @Test fun optionalProfileDetailsSurviveReload() {
        val cached = ProfileData(email = "me@example.com", backendUserId = 3, roleId = 2,
            role = "Frontend-разработчик", photoBase64 = "image", education = "Университет", courses = "Курс", uiLanguage = "en",
            school = "БГУ", specialty = "Информатика", studyStatus = "Учусь сейчас", graduationYear = "2027",
            courseProvider = "Stepik", courseYear = "2026", certificateUrl = "https://example.com/certificate")
        val server = ProfileData(email = "ME@example.com", backendUserId = 3, roleId = 2, role = "Frontend", about = "С сервера")
        val merged = server.withLocalDetails(cached)
        assertEquals("image", merged.photoBase64)
        assertEquals("Университет", merged.education)
        assertEquals("Курс", merged.courses)
        assertEquals("en", merged.uiLanguage)
        assertEquals(cached.school, merged.school)
        assertEquals(cached.specialty, merged.specialty)
        assertEquals(cached.studyStatus, merged.studyStatus)
        assertEquals(cached.graduationYear, merged.graduationYear)
        assertEquals(cached.courseProvider, merged.courseProvider)
        assertEquals(cached.courseYear, merged.courseYear)
        assertEquals(cached.certificateUrl, merged.certificateUrl)
        assertEquals("Frontend-разработчик", merged.role)
        assertEquals("С сервера", merged.about)
    }
    @Test fun anotherAccountNeverInheritsPhoto() {
        val other = ProfileData(email = "other@example.com", backendUserId = 4)
        assertEquals("", other.withLocalDetails(ProfileData(email = "me@example.com", backendUserId = 3, photoBase64 = "private")).photoBase64)
    }
    @Test fun typedSkillsAreTrimmedAndDeduplicated() {
        assertEquals(listOf("Kotlin", "Figma"), parseSkills(" Kotlin, Figma, kotlin, ,"))
        assertEquals(listOf(7, 9), resolveSkillIds(parseSkills("kotlin, Figma"), skills))
    }
    @Test fun unsupportedSkillCannotSilentlyDisappear() {
        val error = assertFailsWith<IllegalArgumentException> { resolveSkillIds(listOf("Kotlin", "Unknown"), skills) }
        assertTrue(error.message.orEmpty().contains("Unknown"))
    }
    @Test fun roleAliasesUseRealBackendIds() {
        assertEquals(2, requireRoleId("Frontend-разработчик", roles))
        assertEquals(4, requireRoleId("UI/UX-дизайнер", roles))
        assertFailsWith<IllegalArgumentException> { requireRoleId("Несуществующая роль", roles) }
    }
    @Test fun projectRoundTripPreservesFieldsAndDraftVisibility() {
        val project = ProjectData(title = " Test ", description = "Описание проекта", role = "Frontend-разработчик",
            skills = "kotlin, Kotlin, Figma", workFormat = "Гибридный", employment = "Частичная занятость")
        val dto = project.toWriteDto(roles, skills)
        assertEquals("Test", dto.title)
        assertEquals("draft", dto.visibility)
        assertEquals(listOf(2), dto.roleIds)
        assertEquals(2, dto.skills.size)
        assertEquals("hybrid", dto.workFormat)
        assertEquals("part_time", dto.commitment)
        val restored = ProjectDto(1, 3, dto.title, dto.description, "closed", "published", "today",
            dto.workFormat, dto.commitment, dto.skills, dto.roleIds).toProject(roles, skills)
        assertEquals("published", restored.visibility)
        assertFalse(restored.published) // Recruitment can be closed while card stays published.
        assertEquals(project.workFormat, restored.workFormat)
        assertEquals(project.employment, restored.employment)
    }
    @Test fun projectFormMatchesBackendLimits() {
        val short = ProjectData(title = "TeamFlow", description = "rgrfv", role = "Frontend-разработчик",
            skills = "Kotlin", workFormat = "Удалённо", employment = "Полная занятость")
        assertTrue(projectFormError(short, roles, publish = true).orEmpty().contains("5 симв"))
        val valid = short.copy(description = "Учебный проект")
        assertNull(projectFormError(valid, roles, publish = true))
        assertNull(projectFormError(valid.copy(role = "", workFormat = "", employment = ""), roles, publish = false))
        assertTrue(projectFormError(valid.copy(role = ""), roles, publish = true).orEmpty().contains("специализацию"))
        assertTrue(projectFormError(valid.copy(skills = "x".repeat(81)), roles, publish = true).orEmpty().contains("80"))
    }
    @Test fun publishingSavedDraftStartsRecruitment() {
        val draft = ProjectData(id = 1, visibility = "draft", published = false)
        assertTrue(draft.forSaving("published", editing = true).published)
        assertTrue(ProjectData().forSaving("published", editing = false).published)
        assertFalse(ProjectData().forSaving("draft", editing = false).published)
    }
    @Test fun savingPublishedClosedProjectDoesNotReopenRecruitment() {
        val closed = ProjectData(id = 1, visibility = "published", published = false)
        assertFalse(closed.forSaving("published", editing = true).published)
        assertFalse(closed.copy(visibility = "hidden").forSaving("published", editing = true).published)
        assertTrue(closed.copy(published = true).forSaving("hidden", editing = true).published)
    }
    @Test fun filtersCombineRoleSkillAndSearch() {
        fun matches(role: String, skill: String, query: String) = catalogMatches("Frontend", listOf("Kotlin"), listOf("Учебная команда", "Kotlin"), role, skill, query)
        assertTrue(matches("Frontend", "kotlin", " команда "))
        assertFalse(matches("Backend", "Kotlin", ""))
        assertFalse(matches("Frontend", "Figma", ""))
        assertFalse(matches("Все роли", "Любые навыки", "нет такого"))
    }
    @Test fun dropdownNearBottomOpensAboveWithinWindow() {
        val pos = BoundedMenuPositionProvider().calculatePosition(IntRect(20, 650, 380, 700), IntSize(400, 800), LayoutDirection.Ltr, IntSize(360, 300))
        assertEquals(IntOffset(20, 350), pos)
    }
    @Test fun chatRetriesAndSocketEventsDoNotDuplicateMessage() {
        val message = ChatMessageDto("1", "match:1", 3, "retry-id", "Привет", "2026-01-01")
        assertEquals(1, mergeMessages(listOf(message), message).size)
        assertEquals(1, mergeMessages(listOf(message), message.copy(id = "2")).size)
        assertEquals(2, mergeMessages(listOf(message), message.copy(id = "3", senderUserId = 4)).size)
    }
    @Test fun delayedReplyCannotAppearInAnotherConversation() {
        val active = ChatMessageDto("1", "match:2", 4, "active", "Чат 2", "now")
        val oldReply = active.copy(id = "2", conversationId = "match:1", clientMessageId = "old")
        assertEquals(listOf(active), mergeMessages(listOf(active), oldReply, "match:2"))
        assertEquals(listOf(active), mergeMessages(listOf(active), oldReply, null))
    }
    @Test fun acknowledgementDoesNotEraseTheNextTypedMessage() {
        assertEquals("", clearAcknowledgedDraft(" Привет ", "Привет"))
        assertEquals("Следующий вопрос", clearAcknowledgedDraft("Следующий вопрос", "Привет"))
    }
    @Test fun onboardingAndMatchDecodeBackendContract() {
        val onboarding = Json.decodeFromString<OnboardingReadDto>("""{"mode":"project","profile":{"exists":true,"complete":true},"project":{"exists":true,"complete":true},"next_setup":"none","can_create_project":false}""")
        assertFalse(onboarding.canCreateProject)
        val match = Json.decodeFromString<MatchDto>("""{"id":1,"project_id":2,"candidate_id":3,"created_at":"now","room_key":"match:1"}""")
        assertEquals(3, match.candidateId)
    }
}
