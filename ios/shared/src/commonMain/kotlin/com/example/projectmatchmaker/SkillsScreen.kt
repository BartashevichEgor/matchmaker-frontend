package com.example.projectmatchmaker

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun SkillsScreen(
    profile: ProfileData,
    onProfileChange: (ProfileData) -> Unit,
    canCreate: Boolean,
    onBack: () -> Unit,
    onCreate: (List<String>) -> Unit,
    onEducationSelect: () -> Unit,
    onCatalog: () -> Unit,
    onMatches: () -> Unit = {},
    onChats: () -> Unit = {},
    errorMessage: String? = null,
    isSaving: Boolean = false,
) {
    var skillText by remember { mutableStateOf("") }
    var coursesExpanded by remember { mutableStateOf(false) }
    var educationExpanded by remember { mutableStateOf(false) }

    ScreenFrame(
        selected = MainDestination.PROFILE,
        onCatalog = onCatalog,
        onProfile = {},
        onMatches = onMatches,
        onChats = onChats,
    ) {
        PageCard {
            ResponsivePageColumn {
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                    PageTitle("Создание профиля")
                    Text("Шаг 2 из 2 · Навыки и образование", color = MutedTextColor, fontSize = 12.sp)
                    StepProgress(1f)

                    FormLabel("Навыки *")
                    if (profile.skills.isNotEmpty()) {
                        SkillChips(profile.skills) { removed ->
                            onProfileChange(profile.copy(skills = profile.skills - removed))
                        }
                    }
                    Box(Modifier.padding(top = 4.dp)) {
                        FormField(skillText, { skillText = it }, "Например: Kotlin, Figma, SQL")
                        Text(
                            "+",
                            color = PrimaryButtonColor,
                            fontSize = 30.sp,
                            modifier = Modifier.align(Alignment.CenterEnd).clickable {
                                val added = parseSkills((profile.skills + skillText).joinToString(","))
                                if (added.isNotEmpty()) {
                                    onProfileChange(profile.copy(skills = added))
                                    skillText = ""
                                }
                            }.padding(horizontal = 15.dp),
                        )
                    }
                    Text(
                        "Введи технологии через запятую. Нажми + или сохрани профиль — введённые навыки добавятся.",
                        color = MutedTextColor,
                        fontSize = 11.sp,
                        lineHeight = 15.sp,
                        modifier = Modifier.padding(top = 5.dp, bottom = 8.dp),
                    )

                    FormLabel("Опыт работы")
                    FormField(
                        profile.experience,
                        { onProfileChange(profile.copy(experience = it)) },
                        "Учебные и личные проекты",
                    )
                    FormLabel("Формат работы")
                    ProjectSelectField(profile.workFormat.toCatalogWorkFormat().orEmpty(), "Выберите формат работы", listOf("Удалённо", "Гибридный", "В офисе")) {
                        onProfileChange(profile.copy(workFormat = when (it) { "Гибридный" -> "hybrid"; "В офисе" -> "onsite"; else -> "remote" }))
                    }

                    ExpandableHeader(
                        "Образование",
                        expanded = educationExpanded,
                        onClick = { educationExpanded = !educationExpanded },
                    )
                    if (educationExpanded) {
                        Text("Необязательно. Укажи уровень и место обучения.", color = MutedTextColor, fontSize = 12.sp, modifier = Modifier.padding(vertical = 14.dp))
                        FormLabel("Уровень образования")
                        ProjectSelectField(profile.education, "Выберите уровень", educationLevels) {
                            onProfileChange(profile.copy(education = it))
                        }
                        FormLabel("Учебное заведение")
                        FormField(profile.school, { onProfileChange(profile.copy(school = it)) }, "Например, БГУ")
                        FormLabel("Специальность / направление")
                        FormField(profile.specialty, { onProfileChange(profile.copy(specialty = it)) }, "Например, информатика")
                        FormLabel("Статус обучения")
                        ProjectSelectField(profile.studyStatus, "Выберите статус", listOf("Учусь сейчас", "Обучение завершено", "Обучение не завершено")) {
                            onProfileChange(profile.copy(studyStatus = it))
                        }
                        FormLabel("Год окончания или планируемый год")
                        FormField(profile.graduationYear, { onProfileChange(profile.copy(graduationYear = it.filter(Char::isDigit).take(4))) }, "Например, 2027")
                    }
                    ExpandableHeader("Курсы и сертификаты", coursesExpanded) {
                        coursesExpanded = !coursesExpanded
                    }
                    if (coursesExpanded) {
                        Text(
                            "Укажи пройденные курсы или сертификаты. Например: Kotlin Basics — JetBrains, 2025.",
                            color = MutedTextColor,
                            fontSize = 11.sp,
                            lineHeight = 15.sp,
                            modifier = Modifier.padding(start = 10.dp, top = 8.dp, bottom = 4.dp),
                        )
                        FormLabel("Название курса")
                        FormField(
                            profile.courses,
                            { onProfileChange(profile.copy(courses = it)) },
                            "Например, Основы Python",
                        )
                        FormLabel("Школа / организатор")
                        FormField(profile.courseProvider, { onProfileChange(profile.copy(courseProvider = it)) }, "Например, Stepik")
                        FormLabel("Год завершения курса")
                        FormField(profile.courseYear, { onProfileChange(profile.copy(courseYear = it.filter(Char::isDigit).take(4))) }, "Например, 2026")
                        FormLabel("Ссылка на сертификат")
                        FormField(profile.certificateUrl, { onProfileChange(profile.copy(certificateUrl = it)) }, "https://")
                    }
                    Spacer(Modifier.height(12.dp))
                }

                errorMessage?.let { Text(it, color = ErrorColor, fontSize = 12.sp, modifier = Modifier.padding(vertical = 8.dp)) }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        onClick = onBack,
                        modifier = Modifier.weight(1f).height(48.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PanelBgColor),
                        border = BorderStroke(1.dp, BorderColor),
                    ) {
                        Text("Назад", color = PrimaryButtonColor, fontWeight = FontWeight.Bold)
                    }
                    Box(Modifier.weight(2f)) {
                        val allSkills = parseSkills((profile.skills + skillText).joinToString(","))
                        PrimaryButton(if (isSaving) "Сохраняем…" else "Сохранить профиль", { onCreate(allSkills) }, canCreate && allSkills.isNotEmpty())
                    }
                }
            }
        }
    }
}

@Preview(name = "Профиль · шаг 2", widthDp = 390, heightDp = 844, showBackground = true)
@Composable
fun SkillsScreenPreview() {
    MaterialTheme {
        SkillsScreen(
            ProfileData(skills = listOf("Figma", "UX", "Mermaid"), experience = "Учебные и личные проекты"),
            {},
            true,
            {},
            {},
            {},
            {},
        )
    }
}
