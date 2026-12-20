package com.example.projectmatchmaker

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.launch
import com.example.projectmatchmaker.auth.AuthRepository
import com.example.projectmatchmaker.auth.TokenStorage
import com.example.projectmatchmaker.auth.ProfileStorage
import com.example.projectmatchmaker.network.CardsApi
import com.example.projectmatchmaker.network.ChatApi
import com.example.projectmatchmaker.network.CatalogItemDto
import com.example.projectmatchmaker.network.CandidateScoreDto
import com.example.projectmatchmaker.network.ProfileReadDto
import com.example.projectmatchmaker.network.ProfileUpdateDto
import com.example.projectmatchmaker.network.ProfileSkillsRequestDto
import com.example.projectmatchmaker.network.ProjectWriteDto
import com.example.projectmatchmaker.network.ProjectSkillDto
import com.example.projectmatchmaker.network.ProjectDto
import com.example.projectmatchmaker.network.SkillLevelDto
import com.example.projectmatchmaker.network.MatchDto
import com.example.projectmatchmaker.network.ApiException
import com.example.projectmatchmaker.network.ChatMessageDto
import kotlin.io.encoding.Base64

private const val DEFAULT_USE_BACKEND = true

private enum class AppScreen {
    RESTORING,
    LOGIN,
    REGISTER,
    VERIFY_EMAIL,
    FORGOT_PASSWORD,
    CREATE_PROFILE,
    ROLE_SELECTION,
    ADD_SKILLS,
    EDUCATION_LEVEL,
    CREATE_PROJECT,
    MANAGE_PROJECT,
    RESET_PASSWORD,
    PROFILE,
    SETTINGS,
    FAVORITES,
    CATALOG,
    MATCHES,
    CHATS,
}

/**
 * Навигация приложения. Обычный запуск использует backend, а preview передаёт
 * useBackend=false, чтобы каждый экран можно было просматривать без сервера.
 */
@Composable
fun App(useBackend: Boolean = DEFAULT_USE_BACKEND) {
    var screen by remember { mutableStateOf(if (useBackend && !TokenStorage.getToken().isNullOrBlank()) AppScreen.RESTORING else AppScreen.LOGIN) }
    var restoreRevision by remember { mutableStateOf(0) }
    var profile by remember { mutableStateOf(ProfileStorage.load() ?: ProfileData()) }
    var project by remember { mutableStateOf(ProjectData()) }
    var isSavingProfile by remember { mutableStateOf(false) }
    var isLoggingOut by remember { mutableStateOf(false) }
    var photoDirty by remember { mutableStateOf(false) }
    var profileSaveError by remember { mutableStateOf<String?>(null) }
    var projectDirty by remember { mutableStateOf(false) }
    var swipePending by remember { mutableStateOf(false) }
    var requestedMatchId by remember { mutableStateOf<Int?>(null) }
    var isSavingProject by remember { mutableStateOf(false) }
    var projectSaveError by remember { mutableStateOf<String?>(null) }
    var favorites by remember { mutableStateOf(emptySet<FavoriteItem>()) }
    var catalogProjects by remember { mutableStateOf(emptyList<CatalogProjectItem>()) }
    var catalogPeople by remember { mutableStateOf(emptyList<CatalogPersonItem>()) }
    var catalogLoading by remember { mutableStateOf(false) }
    var catalogError by remember { mutableStateOf<String?>(null) }
    var catalogReloadKey by remember { mutableStateOf(0) }
    var sessionRevision by remember { mutableStateOf(0) }
    var matchReloadKey by remember { mutableStateOf(0) }
    var joiningMatchId by remember { mutableStateOf<Int?>(null) }
    var notifications by remember { mutableStateOf(emptyList<com.example.projectmatchmaker.network.NotificationDto>()) }
    var matchItems by remember { mutableStateOf<List<MatchDto>?>(null) }
    var incomingExamples by remember { mutableStateOf(emptyList<IncomingExample>()) }
    var respondingToExample by remember { mutableStateOf<String?>(null) }
    var acceptedIncomingMatchId by remember { mutableStateOf<Int?>(null) }
    var demoChatRequest by remember { mutableStateOf(0) }
    var requestedDemoChatId by remember { mutableStateOf("demo:codegarden") }
    var demoChatMessages by remember { mutableStateOf(emptyMap<String, List<ChatMessageDto>>()) }
    var incomingLikeAccepted by remember { mutableStateOf(false) }
    var incomingLikeDismissed by remember { mutableStateOf(false) }
    var roleCatalog by remember { mutableStateOf(emptyList<CatalogItemDto>()) }
    var skillCatalog by remember { mutableStateOf(emptyList<CatalogItemDto>()) }
    var ownedProjectId by remember { mutableStateOf<Int?>(null) }
    var developerCardComplete by remember { mutableStateOf(false) }
    var projectCardComplete by remember { mutableStateOf(false) }
    var onboardingMode by remember { mutableStateOf("developer") }
    var nextSetup by remember { mutableStateOf("profile") }
    var backendError by remember { mutableStateOf<String?>(null) }
    val coroutineScope = rememberCoroutineScope()
    val authRepository = remember(useBackend) { if (useBackend) AuthRepository() else null }
    val cardsApi = remember(useBackend) {
        if (useBackend) CardsApi(accessToken = { TokenStorage.getToken() }, refreshSession = { authRepository?.refreshSession()?.isSuccess == true }) else null
    }
    val chatApi = remember(useBackend) {
        if (useBackend) ChatApi(accessToken = { TokenStorage.getToken() }) else null
    }
    val onlineBroadcast = rememberOnlineBroadcast(
        api = chatApi,
        token = TokenStorage.getToken(),
        active = useBackend && authRepository?.hasSavedSession() == true && screen !in setOf(
            AppScreen.RESTORING, AppScreen.LOGIN, AppScreen.REGISTER, AppScreen.VERIFY_EMAIL, AppScreen.FORGOT_PASSWORD, AppScreen.RESET_PASSWORD,
        ),
        onUnauthorized = {
            coroutineScope.launch {
                if (authRepository?.refreshSession()?.isSuccess == true) sessionRevision += 1
                else {
                    authRepository?.logout()
                    backendError = "Сессия истекла. Войдите снова."
                    screen = AppScreen.LOGIN
                }
            }
        },
    )

    suspend fun refreshOnboarding(api: CardsApi, applyMode: Boolean = false) {
        val state = api.onboarding()
        if (applyMode) {
            onboardingMode = state.mode
            profile = profile.copy(registrationMode = state.mode)
        }
        developerCardComplete = state.profile.complete
        projectCardComplete = state.project.complete
        nextSetup = state.nextSetup
    }

    suspend fun refreshFavorites(api: CardsApi) {
        val people = api.favoriteProfiles().map { item ->
            FavoriteItem(
                type = FavoriteType.PERSON,
                id = item.userId.toString(),
                title = listOf(item.firstName, item.lastName).filter(String::isNotBlank).joinToString(" ").ifBlank { item.username },
                subtitle = item.roleId?.let { id -> roleCatalog.firstOrNull { it.id == id }?.name }.orEmpty(),
                skills = item.skills.mapNotNull { skill -> skillCatalog.firstOrNull { it.id == skill.skillId }?.name },
            )
        }
        val projects = api.favoriteProjects().map { item ->
            FavoriteItem(
                type = FavoriteType.PROJECT,
                id = item.id.toString(),
                title = item.title,
                subtitle = item.roleIds.firstOrNull()?.let { id -> roleCatalog.firstOrNull { it.id == id }?.name }.orEmpty(),
                skills = item.skills.mapNotNull { skill -> skillCatalog.firstOrNull { it.id == skill.skillId }?.name },
            )
        }
        favorites = (people + projects).toSet() + favorites.filter { it.id.startsWith("demo:") }
    }

    suspend fun ensureSkills(api: CardsApi, names: List<String>) {
        require(names.size <= 100) { "Можно добавить не больше 100 навыков." }
        require(names.all { it.trim().length <= 80 }) { "Каждый навык должен содержать не больше 80 символов." }
        for (name in names.distinctBy { it.trim().lowercase() }) {
            if (skillCatalog.none { it.name.equals(name.trim(), ignoreCase = true) }) {
                val created = api.createSkill(name)
                skillCatalog = (skillCatalog + created).distinctBy { it.id }
            }
        }
    }

    fun toggleFavorite(item: FavoriteItem) {
        val saved = item !in favorites
        if (item.id.startsWith("demo:")) {
            favorites = if (saved) favorites + item else favorites - item
            return
        }
        val targetId = item.id.toIntOrNull() ?: return
        coroutineScope.launch {
            runCatching {
                cardsApi?.setFavorite(if (item.type == FavoriteType.PERSON) "profile" else "project", targetId, saved)
            }.onSuccess {
                favorites = if (saved) favorites + item else favorites - item
            }.onFailure { backendError = it.message ?: "Не удалось обновить избранное" }
        }
    }

    suspend fun ensureRole(api: CardsApi, name: String): Int {
        resolveRoleId(name, roleCatalog)?.let { return it }
        val created = api.createRole(name)
        roleCatalog = (roleCatalog + created).distinctBy { it.id }
        return created.id
    }

    DisposableEffect(authRepository, cardsApi, chatApi) {
        onDispose {
            authRepository?.close()
            cardsApi?.close()
            chatApi?.close()
        }
    }

    androidx.compose.runtime.LaunchedEffect(profile) {
        if (profile != ProfileData()) ProfileStorage.save(profile)
    }

    fun routeAfterRestore() {
        screen = when (setupDestination(nextSetup, developerCardComplete, ownedProjectId != null)) {
            SetupDestination.PROFILE_FORM -> AppScreen.CREATE_PROFILE
            SetupDestination.PROJECT_FORM -> AppScreen.CREATE_PROJECT
            SetupDestination.READY -> AppScreen.PROFILE
        }
    }

    suspend fun loadAccount(email: String) {
        val api = cardsApi ?: return
        val cached = ProfileStorage.loadForAccount(email) ?: ProfileData()
        roleCatalog = api.allRoles()
        skillCatalog = api.allSkills()
        val state = api.onboarding()
        onboardingMode = state.mode
        developerCardComplete = state.profile.complete
        projectCardComplete = state.project.complete
        nextSetup = state.nextSetup
        // /profiles/me also supplies identity for project-only accounts.
        val serverProfile = api.myProfile()
        val serverPhoto = if (serverProfile.hasPhoto) {
            runCatching { Base64.encode(api.myProfileAvatar()) }.getOrNull()
        } else ""
        val restoredProfile = serverProfile.toProfile(roleCatalog, skillCatalog, email).withLocalDetails(cached)
        profile = restoredProfile.copy(
                photoBase64 = serverPhoto ?: restoredProfile.photoBase64,
                registrationMode = if (cached.email.equals(email, true)) cached.registrationMode else state.mode,
            )
        photoDirty = false
        val owned = api.projects(mine = true).firstOrNull()
        ownedProjectId = owned?.id
        project = owned?.toProject(roleCatalog, skillCatalog) ?: ProjectData()
        projectDirty = false
        ProfileStorage.save(profile)
        runCatching { refreshFavorites(api) }
        backendError = null
        profileSaveError = null
        projectSaveError = null
    }

    androidx.compose.runtime.LaunchedEffect(useBackend, restoreRevision) {
        if (useBackend && cardsApi != null && authRepository?.hasSavedSession() == true) {
            runCatching { loadAccount(profile.email) }
                .onSuccess { routeAfterRestore() }
                .onFailure { error ->
                    backendError = error.toUserMessage()
                    if ((error as? ApiException)?.statusCode == 401) {
                        authRepository.logout()
                        screen = AppScreen.LOGIN
                    } else if (profile.isReadyForMainApp()) {
                        developerCardComplete = true
                        screen = AppScreen.PROFILE
                    }
                }
        }
    }

    androidx.compose.runtime.LaunchedEffect(screen, useBackend, sessionRevision, catalogReloadKey, matchReloadKey) {
        val canUseBackend = useBackend && authRepository?.hasSavedSession() == true
        if (canUseBackend && cardsApi != null) {
            if (screen == AppScreen.CATALOG) {
                catalogLoading = true
                catalogError = null
                backendError = null
                val errors = mutableListOf<Throwable>()
                var ownedId = ownedProjectId
                runCatching { cardsApi.projects(mine = true).firstOrNull() }
                    .onSuccess { owned ->
                        ownedId = owned?.id
                        ownedProjectId = ownedId
                    }
                    .onFailure { errors += it }

                if (developerCardComplete) {
                    runCatching { cardsApi.recommendedProjects() }
                        .onSuccess { projects -> catalogProjects = projects.map { item ->
                            CatalogProjectItem(
                                title = item.project.title,
                                description = item.project.description,
                                role = item.project.roleIds.firstOrNull()?.let { id -> roleCatalog.firstOrNull { it.id == id }?.name } ?: "Ищем участников",
                                skills = item.project.skills.mapNotNull { skill -> skillCatalog.firstOrNull { it.id == skill.skillId }?.name },
                                score = (item.score * 100).toInt(),
                                id = item.project.id,
                                workFormat = item.project.workFormat.toCatalogWorkFormat(),
                                employment = when (item.project.commitment) {
                                    "full_time" -> "Полная занятость"
                                    "part_time" -> "Частичная занятость"
                                    else -> "Гибкий график"
                                },
                            )
                        } }
                        .onFailure { errors += it }
                } else catalogProjects = emptyList()

                if (projectCardComplete && ownedId != null) {
                    runCatching { cardsApi.recommendedCandidates(ownedId) }
                        .onSuccess { candidates -> catalogPeople = candidates.map { it.toCatalogPerson(roleCatalog, skillCatalog) } }
                        .onFailure { errors += it }
                } else if (!projectCardComplete || ownedId == null) catalogPeople = emptyList()

                val unauthorized = errors.any { (it as? ApiException)?.statusCode == 401 }
                if (unauthorized) {
                    val refreshed = authRepository.refreshSession().isSuccess
                    if (refreshed) {
                        catalogLoading = false
                        catalogReloadKey += 1
                        return@LaunchedEffect
                    }
                    authRepository.logout()
                    backendError = "Сессия истекла. Войдите снова, чтобы загрузить каталог."
                    catalogError = backendError
                    catalogLoading = false
                    screen = AppScreen.LOGIN
                    return@LaunchedEffect
                }
                catalogError = errors.map { it.toUserMessage() }.distinct().joinToString("\n").ifBlank { null }
                backendError = catalogError
                catalogLoading = false
            }
            if (screen == AppScreen.PROFILE || screen == AppScreen.CATALOG || screen == AppScreen.MATCHES) {
                runCatching { cardsApi.projects(mine = true).firstOrNull() }.onSuccess { owned ->
                    ownedProjectId = owned?.id
                    if (!projectDirty) project = owned?.toProject(roleCatalog, skillCatalog) ?: ProjectData()
                }
            }
            if (screen == AppScreen.MATCHES) {
                backendError = null
                runCatching { if (cardsApi.isLocalBackend()) loadIncomingExamples() else emptyList() }
                    .onSuccess { incomingExamples = it }.onFailure { incomingExamples = emptyList() }
                runCatching { cardsApi.allMatches() }.onSuccess { matchItems = it }.onFailure { backendError = it.toUserMessage() }
                runCatching { cardsApi.notifications() }.onSuccess { notifications = it }.onFailure { backendError = it.toUserMessage() }
            }
            if (screen == AppScreen.FAVORITES) runCatching { refreshFavorites(cardsApi) }
        }
    }

    val basicProfileIsValid =
        profile.firstName.trim().length >= 2 &&
            profile.lastName.trim().length >= 2 &&
            profile.role.isNotBlank() && profile.about.isNotBlank()
    val skillsAreValid = profile.skills.isNotEmpty()
    val profileIsReady = basicProfileIsValid && skillsAreValid

    val openCatalog = { screen = AppScreen.CATALOG }
    val openMatches = { screen = AppScreen.MATCHES }
    val openChats = { requestedMatchId = null; screen = AppScreen.CHATS }
    val openDemoChat = { conversationId: String -> requestedDemoChatId = conversationId; demoChatRequest += 1; screen = AppScreen.CHATS }
    val openProfile = {
        screen = if (profileIsReady || ownedProjectId != null) AppScreen.PROFILE else AppScreen.CREATE_PROFILE
    }
    fun saveProject(targetVisibility: String) {
        if (isSavingProject) return
        isSavingProject = true
        projectSaveError = null
        coroutineScope.launch {
            try {
                val editing = screen == AppScreen.MANAGE_PROJECT
                val draftToSave = project.forSaving(targetVisibility, editing)
                if (useBackend && cardsApi != null) {
                    if (authRepository?.hasSavedSession() != true) {
                        error("Войдите в аккаунт, чтобы сохранить проект.")
                    }
                    ensureSkills(cardsApi, parseSkills(draftToSave.skills))
                    if (draftToSave.role.isNotBlank()) ensureRole(cardsApi, draftToSave.role)
                    suspend fun saveToBackend(): ProjectDto = if (draftToSave.id == null) {
                        cardsApi.createProject(draftToSave.toWriteDto(roleCatalog, skillCatalog, targetVisibility))
                    } else {
                        cardsApi.updateProject(draftToSave.id, draftToSave.toWriteDto(roleCatalog, skillCatalog, targetVisibility))
                    }
                    val saved = try {
                        saveToBackend()
                    } catch (failure: Throwable) {
                        if ((failure as? ApiException)?.statusCode == 401 && authRepository.refreshSession().isSuccess) {
                            saveToBackend()
                        } else throw failure
                    }
                    val finalProject = if (saved.status != (if (draftToSave.published) "open" else "closed"))
                        cardsApi.updateProjectStatus(saved.id, if (draftToSave.published) "open" else "closed") else saved
                    project = finalProject.toProject(roleCatalog, skillCatalog)
                    ownedProjectId = saved.id
                    projectDirty = false
                    runCatching { refreshOnboarding(cardsApi) }
                } else {
                    project = draftToSave
                }
                backendError = null
                projectSaveError = null
                screen = AppScreen.PROFILE
                sessionRevision += 1
            } catch (failure: Throwable) {
                projectSaveError = failure.toUserMessage()
            } finally {
                isSavingProject = false
            }
        }
    }

    CompositionLocalProvider(LocalUiLanguage provides profile.uiLanguage) {
    MaterialTheme {
        when (screen) {
            AppScreen.RESTORING -> SessionRestoringScreen(
                error = backendError,
                onRetry = { backendError = null; restoreRevision += 1 },
                onLogin = { authRepository?.logout(); screen = AppScreen.LOGIN },
            )
            AppScreen.LOGIN -> LoginScreen(
                onLogin = { email, password ->
                    val result = authRepository?.login(email, password) ?: Result.success(Unit)
                    if (result.isSuccess) {
                        runCatching {
                            if (useBackend) loadAccount(email.trim())
                        }.fold(
                            onSuccess = { Result.success(Unit) },
                            onFailure = { Result.failure(IllegalStateException(it.toUserMessage())) },
                        )
                    } else result
                },
                onAuthenticated = { sessionRevision += 1; routeAfterRestore() },
                onNavigateToRegister = { screen = AppScreen.REGISTER },
                onForgotPassword = { screen = AppScreen.FORGOT_PASSWORD },
            )

            AppScreen.REGISTER -> RegisterScreen(
                initialMode = profile.registrationMode,
                onModeSelected = { profile = profile.copy(registrationMode = it) },
                onRegister = { username, email, password, mode ->
                    val result = authRepository?.register(username, email, password, mode) ?: Result.success(Unit)
                    result.onSuccess {
                        onboardingMode = mode
                        nextSetup = if (mode == "developer") "profile" else "project"
                        profile = ProfileData(username = username.trim(), email = email.trim(), registrationMode = mode)
                    }
                    result
                },
                onAuthenticated = { screen = AppScreen.VERIFY_EMAIL },
                onNavigateToLogin = { screen = AppScreen.LOGIN },
            )

            AppScreen.VERIFY_EMAIL -> VerifyEmailScreen(
                email = profile.email,
                onVerify = { code ->
                    authRepository?.verifyEmail(profile.email, code) ?: Result.success(Unit)
                },
                onVerified = { screen = AppScreen.LOGIN },
                onResend = {
                    authRepository?.resendVerification(profile.email) ?: Result.success(Unit)
                },
                onBack = { screen = AppScreen.REGISTER },
            )

            AppScreen.FORGOT_PASSWORD -> ForgotPasswordScreen(
                onBack = { screen = AppScreen.LOGIN },
                onSendCode = { email ->
                    val result = authRepository?.forgotPassword(email) ?: Result.success(Unit)
                    result.onSuccess { profile = profile.copy(email = email.trim()); screen = AppScreen.RESET_PASSWORD }
                    result
                },
            )

            AppScreen.RESET_PASSWORD -> ResetPasswordScreen(
                email = profile.email,
                onReset = { code, password ->
                    val result = authRepository?.resetPassword(profile.email, code, password) ?: Result.success(Unit)
                    result
                },
                onBack = { screen = AppScreen.LOGIN },
                onDone = { screen = AppScreen.LOGIN },
            )

            AppScreen.CREATE_PROFILE -> CreateProfileScreen(
                profile = profile,
                onProfileChange = {
                    if (it.photoBase64 != profile.photoBase64) photoDirty = true
                    profile = it
                    profileSaveError = null
                },
                canContinue = basicProfileIsValid,
                onNext = { if (basicProfileIsValid) screen = AppScreen.ADD_SKILLS },
                onRoleSelect = { screen = AppScreen.ROLE_SELECTION },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.ROLE_SELECTION -> RoleSelectionScreen(
                selectedRole = profile.role,
                availableRoles = roleCatalog,
                onRoleSelected = { role ->
                    profile = profile.copy(
                        role = role,
                        roleId = resolveRoleId(role, roleCatalog),
                    )
                },
                onDone = { screen = AppScreen.CREATE_PROFILE },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
                onProfile = openProfile,
            )

            AppScreen.ADD_SKILLS -> SkillsScreen(
                profile = profile,
                onProfileChange = { profile = it; profileSaveError = null },
                canCreate = basicProfileIsValid && !isSavingProfile,
                errorMessage = profileSaveError,
                isSaving = isSavingProfile,
                onBack = { screen = AppScreen.CREATE_PROFILE },
                onCreate = { enteredSkills ->
                    if (enteredSkills.isNotEmpty() && !isSavingProfile) {
                        profile = profile.copy(skills = enteredSkills)
                        isSavingProfile = true
                        profileSaveError = null
                        coroutineScope.launch {
                            val draft = profile
                            try {
                                if (useBackend && cardsApi != null) {
                                    check(authRepository?.hasSavedSession() == true) { "Войдите в аккаунт для сохранения." }
                                    val roleId = ensureRole(cardsApi, draft.role)
                                    ensureSkills(cardsApi, draft.skills)
                                    val ids = resolveSkillIds(draft.skills, skillCatalog)
                                    val saved = cardsApi.updateProfile(draft.toUpdateDto(roleId, ids))
                                    if (draft.photoBase64.isNotBlank() && (photoDirty || !saved.hasPhoto)) {
                                        cardsApi.uploadProfileAvatar(Base64.decode(draft.photoBase64))
                                    } else if (draft.photoBase64.isBlank() && photoDirty && saved.hasPhoto) {
                                        cardsApi.deleteProfileAvatar()
                                    }
                                    profile = saved.toProfile(roleCatalog, skillCatalog, draft.email)
                                        .withLocalDetails(draft.copy(roleId = roleId))
                                    photoDirty = false
                                    developerCardComplete = true
                                    runCatching { refreshOnboarding(cardsApi) }
                                }
                                ProfileStorage.save(profile)
                                backendError = null
                                screen = AppScreen.PROFILE
                                sessionRevision += 1
                            } catch (failure: Throwable) {
                                profileSaveError = failure.toUserMessage()
                            } finally { isSavingProfile = false }
                        }
                    }
                },
                onEducationSelect = { screen = AppScreen.EDUCATION_LEVEL },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.EDUCATION_LEVEL -> EducationLevelScreen(
                selected = profile.education,
                onSelect = { profile = profile.copy(education = it) },
                onBack = { screen = AppScreen.ADD_SKILLS },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
                onProfile = openProfile,
            )

            AppScreen.PROFILE -> ProfileScreen(
                profile = profile,
                onEdit = { screen = AppScreen.CREATE_PROFILE },
                onFavorites = { screen = AppScreen.FAVORITES },
                onCreateProject = { screen = if (ownedProjectId == null) AppScreen.CREATE_PROJECT else AppScreen.MANAGE_PROJECT },
                onManageProject = { screen = AppScreen.MANAGE_PROJECT },
                hasProject = project.title.isNotBlank() || ownedProjectId != null,
                onModeChange = { mode -> profile = profile.copy(registrationMode = mode) },
                onSettings = { screen = AppScreen.SETTINGS },
                project = project,
                projectPublished = project.visibility == "published",
                profileComplete = developerCardComplete || !useBackend,
                errorMessage = backendError,
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.SETTINGS -> SettingsScreen(
                language = profile.uiLanguage,
                onLanguageChange = { language ->
                    profile = profile.copy(uiLanguage = language)
                    ProfileStorage.save(profile)
                },
                isLoggingOut = isLoggingOut,
                onLogout = {
                    if (!isLoggingOut) {
                        isLoggingOut = true
                        coroutineScope.launch {
                            ProfileStorage.save(profile)
                            try {
                                authRepository?.logoutFromServer()
                            } finally {
                                authRepository?.logout()
                                profile = ProfileData()
                                project = ProjectData()
                                projectDirty = false
                                photoDirty = false
                                favorites = emptySet()
                                matchItems = null
                                notifications = emptyList()
                                incomingExamples = emptyList()
                                acceptedIncomingMatchId = null
                                respondingToExample = null
                                catalogProjects = emptyList()
                                catalogPeople = emptyList()
                                ownedProjectId = null
                                developerCardComplete = false
                                projectCardComplete = false
                                requestedMatchId = null
                                demoChatMessages = emptyMap()
                                incomingLikeAccepted = false
                                incomingLikeDismissed = false
                                profileSaveError = null
                                projectSaveError = null
                                backendError = null
                                screen = AppScreen.LOGIN
                                sessionRevision += 1
                                isLoggingOut = false
                            }
                        }
                    }
                },
                onBack = openProfile,
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.CREATE_PROJECT -> CreateProjectScreen(
                project = project,
                onProjectChange = { project = it; projectDirty = true; projectSaveError = null },
                roles = roleCatalog,
                isSaving = isSavingProject,
                errorMessage = projectSaveError,
                onSaveDraft = { saveProject("draft") },
                onPublish = { saveProject("published") },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.MANAGE_PROJECT -> ManageProjectScreen(
                project = project,
                onProjectChange = { project = it; projectDirty = true; projectSaveError = null },
                onBack = { screen = AppScreen.PROFILE },
                roles = roleCatalog,
                isSaving = isSavingProject,
                errorMessage = projectSaveError,
                onSave = { saveProject("published") },
                onHide = { saveProject("hidden") },
                onSaveDraft = { saveProject("draft") },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.FAVORITES -> FavoritesScreen(
                favorites = favorites,
                onFavoriteToggle = ::toggleFavorite,
                onBackToProfile = { screen = AppScreen.PROFILE },
                onCatalog = openCatalog,
                onMatches = openMatches,
                onChats = openChats,
            )

            AppScreen.CATALOG -> CatalogScreen(
                favorites = favorites,
                showProjectsInitially = profile.registrationMode == "developer",
                showProjectsTab = developerCardComplete || !useBackend,
                showPeopleTab = projectCardComplete || !useBackend,
                onFavoriteToggle = ::toggleFavorite,
                onCatalog = openCatalog,
                onProfile = openProfile,
                onMatches = openMatches,
                onChats = openChats,
                projects = catalogProjects,
                people = catalogPeople,
                backendEnabled = useBackend && authRepository?.hasSavedSession() == true,
                isLoading = catalogLoading,
                errorMessage = catalogError,
                onRetry = { catalogReloadKey += 1 },
                isSwiping = swipePending,
                onSwipeProject = { projectId, decision ->
                    if (!swipePending && developerCardComplete) {
                        swipePending = true
                        coroutineScope.launch {
                            runCatching { cardsApi?.swipeProject(projectId, decision) }
                                .onSuccess { response ->
                                    catalogProjects = catalogProjects.filterNot { it.id == projectId }
                                    response?.match?.let { match -> matchItems = matchItems.orEmpty().filterNot { it.id == match.id } + match }
                                    catalogError = null
                                }.onFailure { catalogError = it.toUserMessage() }
                            swipePending = false
                        }
                    }
                },
                onSwipePerson = { userId, decision ->
                    val actorProjectId = ownedProjectId
                    if (!swipePending && projectCardComplete && actorProjectId != null) {
                        swipePending = true
                        coroutineScope.launch {
                            runCatching { cardsApi?.swipeCandidate(actorProjectId, userId, decision) }
                                .onSuccess { response ->
                                    catalogPeople = catalogPeople.filterNot { it.id == userId }
                                    response?.match?.let { match -> matchItems = matchItems.orEmpty().filterNot { it.id == match.id } + match }
                                    catalogError = null
                                }.onFailure { catalogError = it.toUserMessage() }
                            swipePending = false
                        }
                    }
                },
            )

            AppScreen.MATCHES -> MatchesScreen(
                onCatalog = openCatalog,
                onChats = openChats,
                onProfile = openProfile,
                backendMatches = matchItems,
                notifications = notifications,
                onReadNotification = { id -> coroutineScope.launch {
                    runCatching { cardsApi?.readNotification(id) }.onSuccess { updated ->
                        if (updated != null) notifications = notifications.map { if (it.id == id) updated else it }
                    }.onFailure { backendError = it.toUserMessage() }
                } },
                errorMessage = backendError,
                onRetry = { matchReloadKey += 1 },
                onOpenMatchChat = { id -> requestedMatchId = id; screen = AppScreen.CHATS },
                backendEnabled = useBackend && authRepository?.hasSavedSession() == true,
                currentUserId = profile.backendUserId,
                incomingExamples = pendingIncomingExamples(incomingExamples, profile.backendUserId, profile.username,
                    profile.registrationMode == "project", ownedProjectId, matchItems),
                respondingTo = respondingToExample,
                acceptedIncomingMatchId = acceptedIncomingMatchId,
                onRespondToExample = { example ->
                    if (respondingToExample == null && cardsApi != null) {
                        val userId = profile.backendUserId
                        val ownerProjectId = ownedProjectId
                        respondingToExample = example.key
                        backendError = null
                        coroutineScope.launch {
                            try {
                                val match = acceptIncomingExample(cardsApi, example, userId, ownerProjectId)
                                if (profile.backendUserId == userId && authRepository?.hasSavedSession() == true) {
                                    matchItems = matchItems.orEmpty().filterNot { it.id == match.id } + match
                                    acceptedIncomingMatchId = match.id
                                    backendError = null
                                    catalogReloadKey += 1
                                }
                            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                                throw cancelled
                            } catch (error: Exception) {
                                if (profile.backendUserId == userId) backendError = error.toUserMessage()
                            } finally {
                                if (respondingToExample == example.key) respondingToExample = null
                            }
                        }
                    }
                },
                incomingLikeAccepted = incomingLikeAccepted,
                incomingLikeDismissed = incomingLikeDismissed,
                onAcceptIncomingLike = { incomingLikeAccepted = true; incomingLikeDismissed = false },
                onDismissIncomingLike = { incomingLikeDismissed = true },
                onOpenIncomingChat = { openDemoChat("demo:codegarden") },
                onOpenDemoChat = { demoId -> openDemoChat("demo:$demoId") },
                joiningMatchId = joiningMatchId,
                onJoinProject = { id ->
                    if (joiningMatchId == null) {
                        joiningMatchId = id
                        coroutineScope.launch {
                            try {
                                checkNotNull(cardsApi).joinProject(id)
                                matchItems = cardsApi.allMatches()
                                backendError = null
                            } catch (cancelled: kotlinx.coroutines.CancellationException) {
                                throw cancelled
                            } catch (error: Exception) {
                                backendError = error.toUserMessage()
                            } finally {
                                joiningMatchId = null
                            }
                        }
                    }
                },
            )
            AppScreen.CHATS -> ChatsScreen(
                onCatalog = openCatalog,
                onMatches = openMatches,
                onProfile = openProfile,
                api = chatApi,
                accessToken = TokenStorage.getToken(),
                currentUserId = profile.backendUserId,
                onlineBroadcast = onlineBroadcast,
                initialDemoChatRequest = demoChatRequest,
                initialMatchId = requestedMatchId,
                initialDemoChatId = requestedDemoChatId,
                demoMessages = demoChatMessages,
                onDemoMessagesChange = { id, messages -> demoChatMessages = demoChatMessages + (id to messages) },
                onSessionUnauthorized = {
                    coroutineScope.launch {
                        if (authRepository?.refreshSession()?.isSuccess == true) sessionRevision += 1
                        else {
                            authRepository?.logout()
                            backendError = "Сессия истекла. Войдите снова, чтобы открыть чаты."
                            screen = AppScreen.LOGIN
                        }
                    }
                },
            )
        }
    }
    }
}

@Composable
@Preview
private fun AppPreview() {
    MaterialTheme { App(useBackend = false) }
}
