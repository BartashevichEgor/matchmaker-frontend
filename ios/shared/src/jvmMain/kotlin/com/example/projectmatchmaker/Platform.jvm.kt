package com.example.projectmatchmaker

class JVMPlatform: Platform {
    override val name: String = "Java ${System.getProperty("java.version")}"
}

actual fun getPlatform(): Platform = JVMPlatform()

@androidx.compose.runtime.Composable
internal actual fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit) = Unit

@androidx.compose.runtime.Composable
internal actual fun SettingsDialogWindow() = Unit
