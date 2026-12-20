package com.example.projectmatchmaker

interface Platform {
    val name: String
}

expect fun getPlatform(): Platform

@androidx.compose.runtime.Composable
internal expect fun PlatformBackHandler(enabled: Boolean = true, onBack: () -> Unit)
