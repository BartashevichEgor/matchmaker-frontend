package com.example.projectmatchmaker

import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.foundation.shape.RoundedCornerShape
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
    onHide: () -> Unit = onBack,
    onSaveDraft: () -> Unit = onBack,
) {
    val formError = projectFormError(project, roles, publish = false)
    val publishError = projectFormError(project, roles, publish = true)
    val visibilityLabel = when (project.visibility) {
        "published" -> "Опубликовано"
        "hidden" -> "Скрыто"
        else -> "Черновик"
    }
    ScreenFrame(MainDestination.PROFILE, onCatalog, onBack, onMatches, onChats) {
        PageCard {
            ResponsivePageColumn(phonePadding = androidx.compose.foundation.layout.PaddingValues(16.dp)) {
                Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())) {
                    PageTitle("Управление проектом")
                    Text("Здесь можно редактировать проект, менять видимость и закрывать набор.", color = MutedTextColor, fontSize = 12.sp)
                    Surface(color = PanelBgColor, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().padding(top = 12.dp)) {
                        Column(Modifier.padding(12.dp)) {
                            FormLabel("Видимость карточки")
                            Surface(color = CardBgColor, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
                                Text(visibilityLabel, color = TextDarkColor, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                            }
                            FormLabel("Статус набора")
                            SecondaryButton(
                                if (project.published) "Открыт, закрыть набор" else "Закрыт, открыть набор",
                                { onProjectChange(project.copy(published = !project.published)) },
                            )
                        }
                    }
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
                    publishError?.let { Text(it, color = ErrorColor, fontSize = 12.sp) }
                    errorMessage?.let { Text(it, color = ErrorColor, fontSize = 12.sp) }
                }
                Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    when (project.visibility) {
                        "draft" -> SecondaryButton("В черновик", onSaveDraft, Modifier.weight(1f), !isSaving && formError == null)
                        "hidden" -> SecondaryButton("Назад", onBack, Modifier.weight(1f), !isSaving)
                        else -> SecondaryButton("Скрыть", onHide, Modifier.weight(1f), !isSaving && formError == null)
                    }
                    PrimaryButton(
                        when {
                            isSaving -> "Сохраняем…"
                            project.visibility == "published" -> "Сохранить"
                            else -> "Опубликовать"
                        },
                        onSave, !isSaving && publishError == null, Modifier.weight(1f),
                    )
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
