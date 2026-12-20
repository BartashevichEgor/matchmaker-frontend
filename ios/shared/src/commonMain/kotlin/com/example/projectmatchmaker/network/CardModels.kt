package com.example.projectmatchmaker.network

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class CatalogItemDto(val id: Int, val name: String)

@Serializable
data class CreateSkillDto(val name: String)

@Serializable
data class NotificationDto(
    val id: Int,
    val type: String,
    val payload: Map<String, kotlinx.serialization.json.JsonElement>,
    @SerialName("created_at") val createdAt: String,
    @SerialName("read_at") val readAt: String? = null,
)

@Serializable
data class ProfileUpdateDto(
    @SerialName("first_name") val firstName: String = "",
    @SerialName("last_name") val lastName: String = "",
    val bio: String = "",
    @SerialName("github_url") val githubUrl: String? = null,
    val experience: String = "",
    val interests: String = "",
    @SerialName("role_id") val roleId: Int? = null,
    val visibility: String = "draft",
    @SerialName("work_format") val workFormat: String = "remote",
    val skills: List<SkillLevelDto> = emptyList(),
)

@Serializable
data class ProfileSkillsRequestDto(val skills: List<SkillLevelDto>)

@Serializable
data class ProjectWriteDto(
    val title: String,
    val description: String,
    val skills: List<ProjectSkillDto> = emptyList(),
    @SerialName("role_ids") val roleIds: List<Int> = emptyList(),
    val kind: String = "project",
    @SerialName("work_format") val workFormat: String = "remote",
    val commitment: String = "flexible",
    val visibility: String = "draft",
    @SerialName("website_url") val websiteUrl: String? = null,
    @SerialName("logo_url") val logoUrl: String? = null,
)

@Serializable
data class SkillLevelDto(
    @SerialName("skill_id") val skillId: Int,
    val level: Int,
)

@Serializable
data class PublicProfileDto(
    @SerialName("user_id") val userId: Int,
    val username: String,
    @SerialName("first_name") val firstName: String,
    @SerialName("last_name") val lastName: String,
    val bio: String,
    @SerialName("github_url") val githubUrl: String? = null,
    val experience: String,
    val interests: String,
    @SerialName("role_id") val roleId: Int? = null,
    @SerialName("work_format") val workFormat: String? = null,
    val skills: List<SkillLevelDto> = emptyList(),
)

@Serializable
data class ProfileReadDto(
    val id: Int,
    @SerialName("user_id") val userId: Int,
    val username: String,
    @SerialName("first_name") val firstName: String,
    @SerialName("last_name") val lastName: String,
    val bio: String,
    @SerialName("birth_date") val birthDate: String? = null,
    @SerialName("github_url") val githubUrl: String? = null,
    val experience: String,
    val interests: String,
    @SerialName("role_id") val roleId: Int? = null,
    @SerialName("has_photo") val hasPhoto: Boolean = false,
    @SerialName("work_format") val workFormat: String = "remote",
    val skills: List<SkillLevelDto> = emptyList(),
)

@Serializable
data class ProjectSkillDto(
    @SerialName("skill_id") val skillId: Int,
    val weight: Int,
)

@Serializable
data class ProjectDto(
    val id: Int,
    @SerialName("owner_id") val ownerId: Int,
    val title: String,
    val description: String,
    val status: String,
    val visibility: String = "draft",
    @SerialName("created_at") val createdAt: String,
    @SerialName("work_format") val workFormat: String? = null,
    val commitment: String = "flexible",
    val skills: List<ProjectSkillDto> = emptyList(),
    @SerialName("role_ids") val roleIds: List<Int> = emptyList(),
    val kind: String = "project",
    @SerialName("website_url") val websiteUrl: String? = null,
    @SerialName("logo_url") val logoUrl: String? = null,
)

@Serializable
data class ProjectScoreDto(
    val project: ProjectDto,
    val score: Double,
    @SerialName("matched_skill_ids") val matchedSkillIds: List<Int> = emptyList(),
)

@Serializable
data class CandidateScoreDto(
    val profile: PublicProfileDto,
    val score: Double,
    @SerialName("matched_skill_ids") val matchedSkillIds: List<Int> = emptyList(),
)

@Serializable
data class SwipeRequestDto(val decision: String)

@Serializable
data class StatusRequestDto(val status: String)

@Serializable
data class MatchDto(
    val id: Int,
    @SerialName("project_id") val projectId: Int,
    @SerialName("candidate_id") val candidateId: Int,
    @SerialName("created_at") val createdAt: String,
    @SerialName("room_key") val roomKey: String,
    val project: ChatProjectSummaryDto? = null,
    val candidate: ChatCandidateSummaryDto? = null,
    @SerialName("candidate_joined") val candidateJoined: Boolean = false,
    @SerialName("candidate_can_join") val candidateCanJoin: Boolean = false,
)

@Serializable
data class SwipeResponseDto(
    val decision: String,
    val match: MatchDto? = null,
)

@Serializable
data class OnboardingCardStatusDto(
    val exists: Boolean,
    val complete: Boolean,
    val visibility: String? = null,
    val status: String? = null,
)

@Serializable
data class OnboardingReadDto(
    val mode: String,
    val profile: OnboardingCardStatusDto,
    val project: OnboardingCardStatusDto,
    @SerialName("next_setup") val nextSetup: String,
    @SerialName("can_create_project") val canCreateProject: Boolean,
)
