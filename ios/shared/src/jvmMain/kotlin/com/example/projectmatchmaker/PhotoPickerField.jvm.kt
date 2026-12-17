package com.example.projectmatchmaker

import androidx.compose.runtime.Composable
import java.util.Base64
import javax.swing.JFileChooser

@Composable
internal actual fun rememberPhotoPicker(onPhotoSelected: (String) -> Unit): () -> Unit = {
    val chooser = JFileChooser().apply {
        dialogTitle = "Выберите фото профиля"
        fileSelectionMode = JFileChooser.FILES_ONLY
    }
    if (chooser.showOpenDialog(null) == JFileChooser.APPROVE_OPTION) {
        onPhotoSelected(Base64.getEncoder().encodeToString(chooser.selectedFile.readBytes()))
    }
}
