package com.example.projectmatchmaker

import com.example.projectmatchmaker.auth.*
import com.example.projectmatchmaker.network.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlin.test.*

class ProfilePersistenceTest {
    @Test fun previousSingleProfileCacheIsMigratedWithoutLosingPhotoAndCourses() {
        val profile = ProfileData(email = "ME@example.com", photoBase64 = "photo", courses = "Kotlin", workFormat = "hybrid")
        val cache = decodeProfileCache(Json.encodeToString(profile))
        assertEquals("me@example.com", cache.active)
        assertEquals(profile, cache.accounts[cache.active])
    }

    @Test fun twoAccountsKeepTheirOwnOptionalFields() {
        val a = ProfileData(email = "a@example.com", courses = "Design", photoBase64 = "a")
        val b = ProfileData(email = "b@example.com", courses = "Python", photoBase64 = "b")
        val restored = decodeProfileCache(Json.encodeToString(ProfileCache(b.email, mapOf(a.email to a, b.email to b))))
        assertEquals(a, restored.accounts[a.email])
        assertEquals(b, restored.accounts[restored.active])
    }

    @Test fun malformedCacheDoesNotPreventApplicationStartup() {
        assertTrue(decodeProfileCache("broken JSON").accounts.isEmpty())
        assertTrue(decodeProfileCache(null).accounts.isEmpty())
    }

    @Test fun serverWorkFormatSurvivesProfileMappingAndSave() {
        val server = ProfileReadDto(1, 2, "user", "Мария", "Волкова", "Дизайнер", experience = "Проекты", interests = "", roleId = 4, workFormat = "hybrid")
        val restored = server.toProfile(listOf(CatalogItemDto(4, "UI/UX")), emptyList(), "a@example.com")
        assertEquals("hybrid", restored.workFormat)
        assertEquals("Гибридный", restored.workFormat.toCatalogWorkFormat())
        assertEquals("hybrid", Json.decodeFromString<ProfileData>(Json.encodeToString(restored)).workFormat)
    }

    @Test fun customRoleIsValidBeforeCatalogCreateRequest() {
        val project = ProjectData(title = "DesignLab", description = "Учебный проект команды", role = "Сервис-дизайнер", workFormat = "Удалённо", employment = "Гибкий график")
        assertNull(projectFormError(project, emptyList(), true))
        assertEquals(listOf(42), project.toWriteDto(listOf(CatalogItemDto(42, "Сервис-дизайнер")), emptyList()).roleIds)
    }
    @Test fun editingProfilePreservesServerInterestsAndExistingSkillLevels() {
        val source = ProfileReadDto(1, 2, "user", "Мария", "Волкова", "Дизайнер", experience = "Проекты",
            interests = "Доступные интерфейсы", roleId = 4, skills = listOf(SkillLevelDto(7, 5)), workFormat = "hybrid")
        val restored = source.toProfile(listOf(CatalogItemDto(4, "UI/UX")), listOf(CatalogItemDto(7, "Figma")), "a@example.com")
        val update = restored.copy(about = "Новое описание").toUpdateDto(4, listOf(7, 8))
        assertEquals(source.interests, update.interests)
        assertEquals(listOf(SkillLevelDto(7, 5), SkillLevelDto(8, 3)), update.skills)
        assertEquals("hybrid", update.workFormat)
    }
    @Test fun editingProjectPreservesCompanyLinksWeightsAndAdditionalRoles() {
        val source = ProjectDto(1, 2, "DesignLab", "Учебный проект", "open", createdAt = "now", roleIds = listOf(4, 5),
            skills = listOf(ProjectSkillDto(7, 5)), kind = "company", websiteUrl = "https://example.com", logoUrl = "https://example.com/logo.png")
        val roles = listOf(CatalogItemDto(4, "UI/UX"), CatalogItemDto(5, "Backend"))
        val skills = listOf(CatalogItemDto(7, "Figma"))
        val update = source.toProject(roles, skills).copy(title = "Новое название").toWriteDto(roles, skills)
        assertEquals("company", update.kind)
        assertEquals(source.websiteUrl, update.websiteUrl)
        assertEquals(source.logoUrl, update.logoUrl)
        assertEquals(source.skills, update.skills)
        assertEquals(source.roleIds, update.roleIds)
    }
}
