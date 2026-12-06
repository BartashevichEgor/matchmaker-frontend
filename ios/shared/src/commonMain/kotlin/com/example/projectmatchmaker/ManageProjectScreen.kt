package com.example.projectmatchmaker

import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun ManageProjectScreen(
    project: ProjectData,
    onProjectChange: (ProjectData) -> Unit,
    onBack: () -> Unit,
    onSave: () -> Unit,
    onCatalog: () -> Unit,
    onMatches: () -> Unit,
    onChats: () -> Unit,
    roles: List<com.example.projectmatchmaker.network.CatalogItemDto> = emptyList(),
    isSaving: Boolean = false,
    errorMessage: String? = null,
) {
    val saveError = projectFormError(project, roles, publish = project.visibility == "published")
    ScreenFrame(MainDestination.PROFILE, onCatalog, {}, onMatches, onChats) {
        PageCard {
            ResponsivePageColumn(phonePadding = androidx.compose.foundation.layout.PaddingValues(16.dp)) {
                androidx.compose.foundation.layout.Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                    PageTitle("Управление проектом")
                    Text("Здесь можно редактировать проект, менять видимость и закрывать набор.", color = MutedTextColor, fontSize = 12.sp)
                    FormLabel("Видимость карточки")
                    SecondaryButton(if (project.visibility == "published") "Опубликовано · скрыть" else "Черновик · опубликовать", { onProjectChange(project.copy(visibility = if (project.visibility == "published") "draft" else "published")) })
                    FormLabel("Статус набора")
                    SecondaryButton(if (project.published) "Закрыть набор" else "Открыть набор", { onProjectChange(project.copy(published = !project.published)) })
                    FormLabel("Название проекта")
                    FormField(project.title, { onProjectChange(project.copy(title = it)) }, "TeamFlow")
                    FormLabel("Описание")
                    FormField(project.description, { onProjectChange(project.copy(description = it)) }, "Сервис для командной работы")
                    FormLabel("Кого ищете")
                    ProjectSelectField(project.role, "Выберите специализацию", (teamRoleGroups.flatMap { it.second.map(TeamRole::title) } + roles.map { it.name }).distinct().filter { resolveRoleId(it, roles) != null }) { onProjectChange(project.copy(role = it)) }
                    FormLabel("Навыки")
                    ProjectSkillsField(project.skills) { onProjectChange(project.copy(skills = it)) }
                    FormLabel("Формат работы")
                    ProjectSelectField(project.workFormat, "Выберите формат работы", listOf("Удалённо", "Гибридный", "В офисе")) { onProjectChange(project.copy(workFormat = it)) }
                    FormLabel("Занятость")
                    ProjectSelectField(project.employment, "Выберите занятость", listOf("Гибкий график", "Полная занятость", "Частичная занятость")) { onProjectChange(project.copy(employment = it)) }
                    saveError?.let { Text(it, color = ErrorColor, fontSize = 12.sp) }
                    errorMessage?.let { Text(it, color = ErrorColor, fontSize = 12.sp) }
                    androidx.compose.foundation.layout.Row(
                        Modifier.fillMaxWidth().padding(top = 18.dp),
                        horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(10.dp),
                    ) {
                        SecondaryButton("Назад", onBack, Modifier.weight(1f))
                        PrimaryButton(if (isSaving) "Сохраняем…" else "Сохранить", onSave, !isSaving && saveError == null, Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Preview(name = "Управление проектом", widthDp = 390, heightDp = 844, showBackground = true)
@Composable
private fun ManageProjectScreenPreview() {
    MaterialTheme {
        ManageProjectScreen(
            ProjectData(
                title = "TeamFlow",
                description = "Сервис",
                role = "Backend-разработчик",
                skills = "Python, SQL",
            ),
            {}, {}, {}, {}, {}, {},
        )
    }
}
