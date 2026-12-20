package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.*

internal fun ProfileReadDto.toProfile(roles: List<CatalogItemDto>, skills: List<CatalogItemDto>, email: String) = ProfileData(
    username = username,
    email = email,
    firstName = firstName,
    lastName = lastName,
    role = roleId?.let { id -> roles.firstOrNull { it.id == id }?.name }.orEmpty(),
    roleId = roleId,
    about = bio,
    skills = this.skills.mapNotNull { skill -> skills.firstOrNull { it.id == skill.skillId }?.name },
    experience = experience,
    workFormat = workFormat,
    interests = interests,
    skillLevels = this.skills.associate { it.skillId to it.level },
    github = githubUrl.orEmpty(),
    backendUserId = userId,
    backendProfileId = id,
)

internal fun ProfileData.isReadyForMainApp(): Boolean =
    firstName.trim().length >= 2 &&
        lastName.trim().length >= 2 &&
        role.isNotBlank() && about.isNotBlank() &&
        skills.isNotEmpty()

internal fun ProfileData.toUpdateDto(resolvedRoleId: Int, skillIds: List<Int>) = ProfileUpdateDto(
    firstName = firstName.trim(), lastName = lastName.trim(), bio = about,
    githubUrl = github.takeIf(String::isNotBlank), experience = experience, interests = interests,
    roleId = resolvedRoleId, visibility = "published", workFormat = workFormat,
    skills = skillIds.map { SkillLevelDto(it, skillLevels[it] ?: 3) },
)

internal fun String?.toCatalogWorkFormat(): String? = when (this?.trim()?.lowercase()) {
    "remote", "remotely", "удаленно", "удалённо" -> "Удалённо"
    "hybrid", "гибрид", "гибридный" -> "Гибридный"
    "office", "onsite", "в офисе", "офис" -> "В офисе"
    else -> this?.trim()?.takeIf(String::isNotBlank)
}

internal fun CandidateScoreDto.toCatalogPerson(roles: List<CatalogItemDto>, skills: List<CatalogItemDto>) = CatalogPersonItem(
    name = listOf(profile.firstName, profile.lastName).filter { it.isNotBlank() }.joinToString(" ").ifBlank { profile.username },
    role = profile.roleId?.let { id -> roles.firstOrNull { it.id == id }?.name }.orEmpty().ifBlank { "Специалист" },
    bio = profile.bio,
    skills = profile.skills.mapNotNull { skill -> skills.firstOrNull { it.id == skill.skillId }?.name },
    score = (score * 100).toInt(),
    id = profile.userId,
    workFormat = profile.workFormat.toCatalogWorkFormat(),
    experience = profile.experience,
    githubUrl = profile.githubUrl,
)

internal fun ProjectDto.toProject(roles: List<CatalogItemDto>, skills: List<CatalogItemDto>) = ProjectData(
    id = id,
    title = title,
    description = description,
    role = roleIds.firstOrNull()?.let { id -> roles.firstOrNull { it.id == id }?.name }.orEmpty(),
    skills = this.skills.mapNotNull { skill -> skills.firstOrNull { it.id == skill.skillId }?.name }.joinToString(", "),
    workFormat = when (workFormat) {
        "hybrid" -> "Гибридный"
        "onsite" -> "В офисе"
        else -> "Удалённо"
    },
    employment = when (commitment) {
        "full_time" -> "Полная занятость"
        "part_time" -> "Частичная занятость"
        else -> "Гибкий график"
    },
    published = status == "open",
    visible = status != "blocked",
    visibility = visibility,
    kind = kind,
    websiteUrl = websiteUrl,
    logoUrl = logoUrl,
    skillWeights = this.skills.associate { it.skillId to it.weight },
    otherRoleIds = roleIds.drop(1),
)

internal fun ProjectData.toWriteDto(
    roles: List<CatalogItemDto>,
    skills: List<CatalogItemDto>,
    visibility: String = this.visibility,
) = ProjectWriteDto(
    title = title.trim(),
    description = description.trim(),
    skills = resolveSkillIds(parseSkills(this.skills), skills).map { ProjectSkillDto(it, skillWeights[it] ?: 3) },
    roleIds = ((if (role.isBlank()) emptyList() else listOf(requireRoleId(role, roles))) + otherRoleIds).distinct(),
    kind = kind,
    websiteUrl = websiteUrl,
    logoUrl = logoUrl,
    workFormat = when (workFormat) {
        "Гибридный" -> "hybrid"
        "В офисе" -> "onsite"
        else -> "remote"
    },
    commitment = when (employment) {
        "Полная занятость" -> "full_time"
        "Частичная занятость" -> "part_time"
        else -> "flexible"
    },
    visibility = visibility,
)

internal fun parseSkills(value: String): List<String> = value.split(',').map(String::trim)
    .filter(String::isNotBlank).distinctBy { it.lowercase() }

/** Publishing a draft starts recruitment; saving a closed published card keeps it closed. */
internal fun ProjectData.forSaving(targetVisibility: String, editing: Boolean): ProjectData = copy(
    visibility = targetVisibility,
    published = if (targetVisibility == "published" && (!editing || visibility == "draft")) true
        else if (editing) published else false,
)

/** Same field limits as the backend ProjectInput schema. */
internal fun projectFormError(project: ProjectData, roles: List<CatalogItemDto>, publish: Boolean): String? {
    val titleLength = project.title.trim().length
    val descriptionLength = project.description.trim().length
    val skills = parseSkills(project.skills)
    return when {
        titleLength < 3 -> "Название проекта: добавьте ещё ${3 - titleLength} симв. (минимум 3)."
        titleLength > 150 -> "Название проекта не должно превышать 150 символов."
        descriptionLength < 10 -> "Описание: добавьте ещё ${10 - descriptionLength} симв. (минимум 10)."
        descriptionLength > 10_000 -> "Описание не должно превышать 10 000 символов."
        skills.size > 100 -> "Можно указать не больше 100 навыков."
        skills.any { it.length > 80 } -> "Каждый навык должен содержать не больше 80 символов."
        project.role.trim().length > 80 -> "Название специализации не должно превышать 80 символов."
        publish && project.role.isBlank() -> "Для публикации выберите специализацию."
        project.workFormat.isNotBlank() && project.workFormat !in listOf("Удалённо", "Гибридный", "В офисе") ->
            "Выберите формат работы из списка."
        publish && project.workFormat.isBlank() -> "Для публикации выберите формат работы."
        project.employment.isNotBlank() && project.employment !in listOf("Гибкий график", "Полная занятость", "Частичная занятость") ->
            "Выберите занятость из списка."
        publish && project.employment.isBlank() -> "Для публикации выберите занятость."
        else -> null
    }
}

internal fun resolveRoleId(name: String, roles: List<CatalogItemDto>): Int? {
    val aliases = mapOf("backend-разработчик" to "Backend", "frontend-разработчик" to "Frontend",
        "ios-разработчик" to "iOS", "ui/ux-дизайнер" to "UI/UX", "devops-инженер" to "DevOps")
    return roles.firstOrNull { it.name.equals(name.trim(), true) }?.id
        ?: aliases[name.trim().lowercase()]?.let { alias -> roles.firstOrNull { it.name.equals(alias, true) }?.id }
}

internal fun requireRoleId(name: String, roles: List<CatalogItemDto>): Int =
    requireNotNull(resolveRoleId(name, roles)) { "Специализация «$name» пока недоступна на сервере. Обновите список или выберите другую." }

internal fun resolveSkillIds(names: List<String>, catalog: List<CatalogItemDto>): List<Int> {
    val unique = names.map(String::trim).filter(String::isNotBlank).distinctBy { it.lowercase() }
    val unknown = unique.filter { name -> catalog.none { it.name.equals(name, true) } }
    require(unknown.isEmpty()) {
        "Сервер пока не поддерживает навыки: ${unknown.joinToString()}. Доступны: ${catalog.joinToString { it.name }}. Введённые данные сохранены в форме."
    }
    return unique.map { name -> catalog.first { it.name.equals(name, true) }.id }
}

/** Optional device fields belong to one account, never to the next signed-in user. */
internal fun ProfileData.withLocalDetails(cached: ProfileData): ProfileData {
    val sameAccount = backendUserId != null && backendUserId == cached.backendUserId ||
        email.isNotBlank() && email.equals(cached.email, true)
    if (!sameAccount) return this
    return copy(photoBase64 = cached.photoBase64, education = cached.education, courses = cached.courses,
        school = cached.school, specialty = cached.specialty, studyStatus = cached.studyStatus,
        graduationYear = cached.graduationYear, courseProvider = cached.courseProvider,
        courseYear = cached.courseYear, certificateUrl = cached.certificateUrl,
        uiLanguage = cached.uiLanguage,
        registrationMode = cached.registrationMode,
        role = if (roleId != null && roleId == cached.roleId && cached.role.isNotBlank()) cached.role else role)
}

internal enum class SetupDestination { PROFILE_FORM, PROJECT_FORM, READY }

internal fun setupDestination(nextSetup: String?, hasSavedProfile: Boolean, hasSavedProject: Boolean): SetupDestination = when {
    nextSetup == "none" -> SetupDestination.READY
    nextSetup == "profile" && !hasSavedProfile -> SetupDestination.PROFILE_FORM
    nextSetup == "project" && !hasSavedProject -> SetupDestination.PROJECT_FORM
    hasSavedProfile || hasSavedProject -> SetupDestination.READY
    nextSetup == "project" -> SetupDestination.PROJECT_FORM
    else -> SetupDestination.PROFILE_FORM
}

internal fun catalogMatches(role: String, skills: List<String>, fields: List<String>, roleFilter: String, skillFilter: String, query: String): Boolean =
    (roleFilter == "Все роли" || role.equals(roleFilter, true)) &&
        (skillFilter == "Любые навыки" || skills.any { it.equals(skillFilter, true) }) &&
        (query.isBlank() || fields.any { it.contains(query.trim(), true) })

