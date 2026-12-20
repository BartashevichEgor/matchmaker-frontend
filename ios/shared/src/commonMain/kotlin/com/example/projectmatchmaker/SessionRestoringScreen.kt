package com.example.projectmatchmaker

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun SessionRestoringScreen(error: String?, onRetry: () -> Unit, onLogin: () -> Unit) {
    Box(Modifier.fillMaxSize().background(DarkBgColor), contentAlignment = Alignment.Center) {
        Column(Modifier.widthIn(max = 440.dp).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("Matchmaker", color = CardBgColor)
            Spacer(Modifier.height(24.dp))
            if (error == null) {
                CircularProgressIndicator(color = CardBgColor)
                Text("Загружаем ваш профиль…", color = CardBgColor, modifier = Modifier.padding(top = 16.dp))
            } else {
                Text(error, color = CardBgColor, modifier = Modifier.padding(bottom = 16.dp))
                PrimaryButton("Повторить подключение", onRetry)
                SecondaryButton("Войти в другой аккаунт", onLogin, Modifier.padding(top = 8.dp))
            }
        }
    }
}
