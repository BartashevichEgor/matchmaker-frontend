package com.example.projectmatchmaker

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import org.jetbrains.compose.resources.DrawableResource
import org.jetbrains.compose.resources.painterResource
import projectmatchmaker.shared.generated.resources.*

private val SettingsDetailColor = Color(0xFF76554D)

@Composable
fun SettingsScreen(
    language: String,
    onLanguageChange: (String) -> Unit,
    onLogout: () -> Unit,
    onBack: () -> Unit,
    onCatalog: () -> Unit,
    onMatches: () -> Unit,
    onChats: () -> Unit,
    isLoggingOut: Boolean = false,
) {
    var choosingLanguage by remember { mutableStateOf(false) }
    var confirmLogout by remember { mutableStateOf(false) }
    val en = language == "en"
    val back = {
        if (!isLoggingOut) {
            if (choosingLanguage) choosingLanguage = false else onBack()
        }
    }
    SettingsBackHandler {
        if (confirmLogout) {
            if (!isLoggingOut) confirmLogout = false
        } else back()
    }
    ScreenFrame(MainDestination.PROFILE,
        onCatalog = { if (!isLoggingOut) onCatalog() },
        onProfile = { if (!isLoggingOut) onBack() },
        onMatches = { if (!isLoggingOut) onMatches() },
        onChats = { if (!isLoggingOut) onChats() },
    ) {
        PageCard {
            ResponsivePageColumn(
                phonePadding = PaddingValues(horizontal = 24.dp, vertical = 12.dp),
                tabletPadding = PaddingValues(horizontal = 64.dp, vertical = 24.dp),
            ) {
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    SettingsButton(
                        if (choosingLanguage) { if (en) "‹  Back to settings" else "‹  К настройкам" }
                        else if (en) "‹  Back to profile" else "‹  К профилю",
                        back, Modifier.width(166.dp), enabled = !isLoggingOut,
                    )
                    Text(if (choosingLanguage) { if (en) "Interface language" else "Язык интерфейса" }
                        else if (en) "Settings" else "Настройки",
                        color = TextDarkColor, fontWeight = FontWeight.Bold, fontSize = 28.sp, lineHeight = 38.sp)
                    if (choosingLanguage) {
                        for ((code, title) in listOf("ru" to "Русский", "en" to "English")) {
                            SettingsLanguageRow(title, selected = code == language) {
                                onLanguageChange(code)
                                choosingLanguage = false
                            }
                        }
                    } else {
                        SettingsActionRow(if (en) "Interface language" else "Язык интерфейса", Res.drawable.icon_language,
                            value = if (en) "English" else "Русский", enabled = !isLoggingOut,
                            onClick = { choosingLanguage = true })
                        SettingsActionRow(if (en) "Sign out" else "Выйти из аккаунта", Res.drawable.icon_signout,
                            destructive = true, enabled = !isLoggingOut, onClick = { confirmLogout = true })
                    }
                }
            }
        }
    }
    if (confirmLogout) {
        Dialog(onDismissRequest = { if (!isLoggingOut) confirmLogout = false },
            properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = !isLoggingOut, dismissOnClickOutside = !isLoggingOut)) {
            SettingsDialogWindow()
            Box(Modifier.fillMaxSize().background(Color(0x6B26090C)).pointerInput(isLoggingOut) {
                detectTapGestures { if (!isLoggingOut) confirmLogout = false }
            }, contentAlignment = Alignment.Center) {
                Box(Modifier.fillMaxWidth().padding(horizontal = 36.dp), contentAlignment = Alignment.Center) {
                    Surface(Modifier.widthIn(max = 318.dp).fillMaxWidth().heightIn(min = 188.dp).pointerInput(Unit) { detectTapGestures {} },
                        color = InputBgColor, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(if (en) "Sign out?" else "Выйти из аккаунта?", color = TextDarkColor,
                                fontSize = 22.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold)
                            Text(if (en) "To return, you will need to sign in again." else "Чтобы вернуться, нужно войти снова.",
                                color = SettingsDetailColor, fontSize = 14.sp, lineHeight = 19.sp)
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                SettingsButton(if (en) "Cancel" else "Отмена", { confirmLogout = false }, Modifier.weight(1f), enabled = !isLoggingOut)
                                SettingsButton(if (isLoggingOut) { if (en) "Signing out…" else "Выходим…" } else if (en) "Sign out" else "Выйти",
                                    onLogout, Modifier.weight(1f), primary = true, enabled = !isLoggingOut)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsActionRow(title: String, icon: DrawableResource, value: String? = null,
    destructive: Boolean = false, enabled: Boolean, onClick: () -> Unit) {
    Surface(Modifier.fillMaxWidth().heightIn(min = 58.dp).clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        color = PanelBgColor, shape = RoundedCornerShape(12.dp)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Image(painterResource(icon), null, Modifier.size(20.dp))
            Text(title, Modifier.weight(1f), color = if (destructive) PrimaryButtonColor else TextDarkColor,
                fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.Bold)
            if (value != null) Text(value, color = SettingsDetailColor, fontSize = 14.sp, lineHeight = 19.sp, maxLines = 1)
            Image(painterResource(Res.drawable.icon_chevron_right), null, Modifier.size(16.dp))
        }
    }
}

@Composable
private fun SettingsLanguageRow(title: String, selected: Boolean, onClick: () -> Unit) {
    Surface(Modifier.fillMaxWidth().heightIn(min = 54.dp).selectable(selected, role = Role.RadioButton, onClick = onClick),
        color = if (selected) InputBgColor else PanelBgColor,
        border = BorderStroke(1.dp, if (selected) PrimaryButtonColor else BorderColor), shape = RoundedCornerShape(12.dp)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(title, Modifier.weight(1f), color = TextDarkColor, fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.Bold)
            Surface(Modifier.size(20.dp), color = Color.Transparent, shape = CircleShape,
                border = BorderStroke(1.dp, if (selected) PrimaryButtonColor else SettingsDetailColor)) {
                Box(contentAlignment = Alignment.Center) {
                    if (selected) Box(Modifier.size(8.dp).background(PrimaryButtonColor, CircleShape))
                }
            }
        }
    }
}

@Composable
private fun SettingsButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, primary: Boolean = false, enabled: Boolean = true) {
    Surface(modifier.heightIn(min = 44.dp).clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        color = if (primary) PrimaryButtonColor else InputBgColor, shape = RoundedCornerShape(12.dp),
        border = if (primary) null else BorderStroke(1.dp, BorderColor)) {
        Box(Modifier.padding(horizontal = 8.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
            Text(text, color = if (primary) CardBgColor else PrimaryButtonColor, fontSize = 15.sp,
                lineHeight = 21.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
internal expect fun SettingsBackHandler(onBack: () -> Unit)

/** Use the design's burgundy scrim rather than adding the platform's black dim layer. */
@Composable
internal expect fun SettingsDialogWindow()
