package com.example.projectmatchmaker

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class SharedLogicAndroidHostTest {
    @Test fun incompleteProfileCannotEnterTheReadyFlow() {
        assertFalse(ProfileData(firstName = "Мария", lastName = "Волкова", role = "UI/UX", about = "Дизайнер").isReadyForMainApp())
    }
    @Test fun projectRegistrationContinuesMissingProject() {
        assertEquals(SetupDestination.PROJECT_FORM, setupDestination("project", hasSavedProfile = true, hasSavedProject = false))
    }
}
